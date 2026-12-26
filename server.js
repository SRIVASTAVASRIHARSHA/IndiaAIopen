import { runSafeguards } from "./safeguards.js";
import { stop } from "./agent.js";
import { dispatch, prompts } from "./voice.js";
import { storage } from "./storage.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { client } from "./tms.js";
import { start, handle, hash, tick, commit, log } from "./workflow.js";
import brands from "./brands.json" with { type: "json" };
process.umask(0o077);
const env = process.env,
  password = env.OPS_PASSWORD;
if (env.RENDER && !password) throw Error("OPS_PASSWORD required");
let db;
const cases = new Map(),
  refs = new Map(),
  locks = new Map(),
  users = new Map(),
  sessions = new Map();
const derive = promisify(crypto.scrypt);
const admin = {username:"ops", role:"admin"};
const attempts = new Map();
const evalIds = new Map();
const links = new Map();
const byCase = new Map();
function chatLink(c) {
  const previous = byCase.get(c.id);
  if (links.get(previous)?.until > Date.now()) return previous;
  const token = crypto.randomUUID();
  links.set(token, {id:c.id, until:Date.now()+86400000});
  byCase.set(c.id,token);
  return token;
}
const judges = new Map();
const simulations = new Set();
const simulator = {
  simulated:true,
  async request(path, body, token) {
    if (path === "sandbox/ndr") return {
      awb:"SIM"+token.slice(0,10), ndr_id:token, brand:"Relay Demo",
      reason_code:body.reason_code, customer:{preferred_language:body.language},
      address:{city:"Bengaluru"}, attempted_at:new Date().toISOString(), attempt_no:1,
    };
    if (path.startsWith("pincodes/")) return {serviceable:path==="pincodes/560001"};
    if (path.startsWith("shipments/") && body && token) return {simulated:true};
    throw Error("Unsupported simulation");
  }
};
async function judgeWorkspace() {
  try { return await sandbox(true); }
  catch { return practiceWorkspace(); }
}
async function practiceWorkspace() {
    const k = crypto.randomUUID();
    judges.set(k, Date.now()+43200000);
    simulations.add(k);
    for (const reason_code of ["CUSTOMER_NOT_REACHABLE","ADDRESS_ISSUE","COD_NOT_READY","CUSTOMER_REFUSED","FUTURE_DELIVERY_REQUESTED"]) {
      await add(await simulator.request("sandbox/ndr",{reason_code, language:"en"},hash(k+reason_code)),k);
    }
    return k;
}
setInterval(() => {
  for(const [tenant,until] of judges) if(until<=Date.now()){
    for(const [id,c] of cases) if(c.key===tenant){
      refs.delete(ref(tenant,c.awb));
      if(c.evalId) evalIds.delete(c.evalId);
      cases.delete(id);
    }
    judges.delete(tenant);
    simulations.delete(tenant);
  }
  for (const [id,s] of sessions) if (s.until <= Date.now()) sessions.delete(id);
  for (const [token,link] of links) if (link.until <= Date.now() || !cases.has(link.id)) {
    links.delete(token);
    if (byCase.get(link.id) === token) byCase.delete(link.id);
  }
  for (const link of links.values()) link.count=0;
  attempts.clear();
}, 60000).unref();

let key = env.TMS_KEY;
async function connectStorage() {
  // The managed database binding can disappear when a free instance expires.
  // Never create a replacement SQLite account store on an ephemeral host.
  if (env.RENDER && !env.DATABASE_URL) return;
  try {
    db = await storage(env);
  } catch (error) {
    if (!env.DATABASE_URL || !env.DATA_SECRET) throw error;
    console.error("Storage unavailable. Guest demo only. Retrying in 60 seconds.");
    setTimeout(connectStorage,60000);
    return;
  }
  for (const { ref: r, data: c } of db.entries) {
    if (r.startsWith("user:")) {
      users.set(c.username,c);
      continue;
    }
    if (r === "sandbox") {
      key ||= c.key;
      continue;
    }
    cases.set(c.id, c);
    if (c.evalId) evalIds.set(c.evalId,c.id);
    refs.set(r, c.id);
  }
  if ((key || env.AUTO_SANDBOX === "true") && env.POLL !== "false") poll();
}
const ref = (k, a) => hash(k + "|" + a);
async function save(c) {
  const r = ref(c.key, c.awb);
  if(!judges.has(c.key)) await db.write(c.id, r, c);
  cases.set(c.id, c);
  if (c.evalId) evalIds.set(c.evalId,c.id);
  refs.set(r, c.id);
}
function add(e, k) {
  const r = ref(k, e.awb);
  return serial(r, async () => {
    const id = refs.get(r);
    if (id) return cases.get(id);
    const c = start(e, k, brands[e.brand]);
    if (simulations.has(k)) log(c,"system","Simulation · no external TMS writes");
    await save(c);
    return c;
  });
}
async function serial(id, fn) {
  const work = (locks.get(id) || Promise.resolve()).catch(() => {}).then(fn);
  locks.set(id, work);
  try {
    return await work;
  } finally {
    if (locks.get(id) === work) locks.delete(id);
  }
}
async function sandbox(guest=false){
  const deadline = AbortSignal.timeout(8000);
  const tenant=await client("").request("sandbox/tenants",{name:"Relay demo"},crypto.randomUUID(),undefined,deadline);
  const k=tenant.api_key;
  if(!k || k===key || judges.has(k) || [...users.values()].some(u=>u.workspace===k))
    throw Error("Sandbox unavailable");
  const page=await client(k).request("ndr?status=open&per_page=50&page=1",undefined,undefined,undefined,deadline);
  if(!page.data?.length) throw Error("No demo shipments");
  if(guest) judges.set(k,Date.now()+43200000);
  await Promise.all(page.data.slice(0,15).map(event=>add(event,k)));
  return k;
}
let sync = env.POLL === "false" ? "Polling paused" : "Waiting for key";
async function poll() {
  try {
    if (!key) {
      const r = await fetch(
        "https://d2fx6o52qv8n2b.cloudfront.net/v1/sandbox/tenants",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Relay pilot" }),
          signal: AbortSignal.timeout(12000),
        },
      );
      if (!r.ok) throw Error("Sandbox unavailable");
      const { api_key } = await r.json();
      if (!api_key) throw Error("Sandbox key missing");
      await db.write("sandbox", "sandbox", { key: api_key });
      key = api_key;
    }
    sync = "Syncing";
    for await (const page of client(key).pages()) {
      await Promise.all(page.map((e) => add(e, key)));
      await new Promise((resolve) => setTimeout(resolve, 2150));
    }
    sync = "Connected";
  } catch {
    sync = "Retrying";
  }
  setTimeout(poll, 60000);
}
await connectStorage();
setInterval(() => {
  for (const c of cases.values()) {
    if (locks.has(c.id)) continue;
    if (c.pending && (!c.retry || Date.now() >= c.retry))
      serial(c.id, () => commit(c, client(c.key), save)).catch(() => {});
    else if (c.state === "Active" && !c.responded && !c.pending) {
      const delay = Number(env.REMINDER_MS || 1800000);
      if (Date.now() - (c.reminded || c.started) < delay) continue;
      serial(c.id, async () => {
        if (!tick(c, Date.now(), delay)) return;
        await save(c);
        if (c.key === key && c.state === "Human") {
          const status = await dispatch(c,env,save);
          if (status) {
            log(c,"system","Voice · "+status);
            await save(c);
          }
        }
      }).catch(() => console.error("Follow-up failed"));
    }
  }
}, 5000);
const info = (c) =>
  Object.fromEntries(
    [
      "id",
      "awb",
      "brand",
      "reason",
      "city",
      "lang",
      "attempt",
      "state",
      "started",
      "updated",
      "finished",
      "outcome",
      "responded",
      "finalScan",
    ].map((k) => [k, c[k]]),
  );
const messages = (c, n) =>
  c.events
    .slice(n)
    .filter((e) => e.role === "agent")
    .map(({ text }) => ({ text }));
const assets = {
  "/": "index.html",
  "/admin": "index.html",
  "/account": "index.html",
  "/chat": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
};
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  const send = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  try {
    const rawPath = req.url.split("?")[0],
      demo = rawPath.startsWith("/api/demo/") || rawPath==="/api/auth/judge",
      privateRoute = rawPath.startsWith("/api/admin/"),
      path = rawPath.replace(/^\/api\/(demo|admin)\//,"/api/ops/"),
      post = req.method === "POST";
    if (path === "/ready") {
      try {
        if (!db) return send({storage:"guest-only"},503);
        await db.check();
        return send({storage:"available",sync});
      } catch { return send({storage:"unavailable"},503); }
    }
    if (path === "/health") return send({
      ok: true, sync: db ? sync : "Storage unavailable",
      storage: db ? "initialized" : "guest-only",
      revision: /^[a-f0-9]{40}$/.test(env.RENDER_GIT_COMMIT || "")
        ? env.RENDER_GIT_COMMIT.slice(0,12) : null,
    });
    if (!db && ["/account","/admin"].includes(path)) {
      res.writeHead(302,{Location:"/"});
      return res.end();
    }
    if (Object.hasOwn(assets, path)) {
      const file = assets[path];
      res.setHeader(
        "Content-Type",
        { js: "text/javascript", css: "text/css", html: "text/html" }[
          file.split(".")[1]
        ] + "; charset=utf-8",
      );
      return res.end(readFileSync("public/" + file));
    }
    if (!db && !demo && !path.startsWith("/api/chat/") && path!=="/api/auth/logout")
      return send({error:"Persistent storage unavailable. Please retry."},503);
    const ops = path.startsWith("/api/ops/");
    const basic = password && req.headers.authorization ===
      "Basic " + Buffer.from("ops:" + password).toString("base64");
    const cookies = (req.headers.cookie || "").split(/;\s*/);
    const getCookie = name=>cookies.find(v=>v.startsWith(name+"="))?.slice(name.length+1);
    const sid = getCookie(demo ? "relay_demo" : "relay_session");
    const session = sessions.get(sid);
    let account = session?.until > Date.now() ?
      (session.guest ?? (session.username === "ops" ? admin : users.get(session.username))) :
      basic ? admin : null;
    if (account?.role==="operator" && session?.practice && judges.has(session.practice))
      account={...account,workspace:session.practice};
    const cookie = (token, seconds) => res.setHeader("Set-Cookie",
      `${demo?"relay_demo":"relay_session"}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}${env.RENDER ? "; Secure" : ""}`);
    if (post && !req.headers["content-type"]?.startsWith("application/json"))
      return send({}, 415);
    req.setEncoding("utf8");
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 8192) return send({}, 413);
    }
    const b = JSON.parse(raw || "{}");
    if (!b || typeof b !== "object" || Array.isArray(b)) return send({},400);
    if(post && path === "/api/auth/logout"){
      if(session?.practice) judges.set(session.practice,Date.now());
      if(session?.guest) judges.set(session.guest.workspace,Date.now());
      sessions.delete(sid);
      cookie("",0);
      return send({ok:true});
    }
    if(post && path==="/api/auth/judge"){
      if(session?.guest && session.until>Date.now())return send({role:"judge"});
      if(judges.size>=100)return send({error:"Demo capacity reached. Try again later."},429);
      const guest={username:"judge",role:"judge",workspace:await judgeWorkspace()};
      const token=crypto.randomUUID();
      sessions.delete(sid);
      sessions.set(token,{guest,until:judges.get(guest.workspace)});
      cookie(token,43200);
      return send({role:"judge"});
    }
    if(post && ["/api/auth/signup","/api/auth/login"].includes(path)){
      const signup = path.endsWith("signup");
      const username = typeof b.username === "string" ? b.username.trim().toLowerCase() : "";
      if(!/^[a-z0-9_]{3,24}$/.test(username) || typeof b.password !== "string" ||
        !b.password || b.password.length>256 || (signup && b.password.length<8))
        return send({error:"Use 3–24 letters, digits or underscores and an 8–256 character password."},400);
      const ip = req.socket.remoteAddress;
      attempts.set(ip,(attempts.get(ip)||0)+1);
      if(attempts.get(ip)>30) return send({error:"Please retry in a minute."},429);
      return await serial("user:"+username,async()=>{
        let user = users.get(username);
        if(signup){
          if(user || username==="ops") return send({error:"Username already registered."},409);
          const salt=crypto.randomBytes(16).toString("hex");
          user={username,salt,digest:(await derive(b.password,salt,64)).toString("hex"),role:"operator"};
        }else if(username==="ops" ? !password || password!==b.password :
          !user || !crypto.timingSafeEqual(await derive(b.password,user.salt,64),Buffer.from(user.digest,"hex")))
          return send({error:"Incorrect username or password."},401);
        let practice;
        if(user?.role==="pending" || (user?.role==="operator" && !user.workspace)){
          user={...user,role:"operator"};
          try { user.workspace=await sandbox(); }
          catch {
            if(judges.size>=100)return send({error:"Practice capacity reached."},429);
            practice=await practiceWorkspace();
          }
          await db.write("user:"+username,"user:"+username,user);
          users.set(username,user);
        }
        sessions.delete(sid);
        const token=crypto.randomUUID();
        sessions.set(token,{username,practice,until:practice?judges.get(practice):Date.now()+43200000});
        cookie(token,43200);
        return send({ok:true,username,role:user?.role || "admin"});
      });
    }
    if(ops && !account) return send({},401);
    if(ops && demo && account.role!=="judge")return send({},401);
    if(privateRoute && account.role!=="admin")return send({},401);
    if(ops && account.role==="suspended") return send({suspended:true},403);
    const isAdmin=account?.role==="admin";
    if(ops && !isAdmin && !account.workspace) return send({},403);
    const reports=isAdmin||account?.role==="judge";
    if (demo && post && path === "/api/ops/safeguards" && account?.role === "judge")
      return send({...await runSafeguards(), revision:env.RENDER_GIT_COMMIT?.slice(0,12) || "local"});
    const workspace=account?.workspace??key;
    if(ops && !reports && ["/api/ops/demo","/api/ops/report"].includes(path)) return send({},403);
    if(path==="/api/ops/users"){
      if(!isAdmin)return send({},403);
      if(post){
        if(!users.has(b.username)||!["operator","suspended"].includes(b.role))return send({},400);
        await serial("user:"+b.username,async()=>{
          const current=users.get(b.username);
          const user={...current,role:current.role==="pending"?"suspended":b.role};

          await db.write("user:"+b.username,"user:"+b.username,user);
          users.set(b.username,user);
        });
      }
      return send({users:Array.from(users.values(),({username,role})=>({username,role}))});
    }
    if (ops && post && path === "/api/ops/demo") {
      if (!workspace) return send({}, 503);
      if (
        ![
          "CUSTOMER_NOT_REACHABLE",
          "ADDRESS_ISSUE",
          "CUSTOMER_REFUSED",
          "FUTURE_DELIVERY_REQUESTED",
          "COD_NOT_READY",
        ].includes(b.reason) ||
        !["en", "hi", "hinglish", "ta", "te"].includes(b.lang) ||
        typeof b.token !== "string" ||
        !/^[a-f0-9-]{36}$/.test(b.token)
      )
        return send({}, 400);
      const event = await (simulations.has(workspace) ? simulator : client(workspace)).request(
        "sandbox/ndr",
        {
          reason_code: b.reason,
          language: b.lang,
          customer_name: "Relay Demo",
        },
        hash("demo:" + workspace + b.token),
      );
      const c = await add(event, workspace);
      if (demo && b.previewVoice === true) {
        return await serial(c.id, async () => {
          if (c.responded || c.muted || c.reminded || c.state !== "Active") return send({},409);
          tick(c,Date.now(),0);
          log(c,"system","Voice preview · simulated wait after reminder · no phone call");
          tick(c,Date.now(),0);
          await save(c);
          return send({id:c.id,voice:prompts[b.lang]});
        });
      }
      return send({ id: c.id });
    }
    if (ops && ["/api/ops/list","/api/ops/report"].includes(path)) {
      const all = Array.from(cases.values()).filter((c) => c.key === workspace);
      const outbound = all.reduce(
        (s, c) =>
          s + c.events.filter((e) => ["agent", "ops"].includes(e.role)).length,
        0,
      );
      const cost =
        outbound * Number(env.MESSAGE_INR || 0) + Number(env.FIXED_INR || 0);
      return send({guestOnly:!db, sync:simulations.has(workspace)?"Simulation":account.workspace?"Sandbox":sync, items: all.map(info), cost:isAdmin?cost:undefined, role:account.role,username:account.username });
    }
    const evaluation =
      env.ENABLE_EVAL === "true" && path.startsWith("/api/eval/conversations");
    if (evaluation && post && path === "/api/eval/conversations") {
      const { awb, tms_api_key: k } = b;
      if (typeof k !== "string" || !k || !/^[-\w]{3,80}$/.test(awb))
        return send({}, 400);
      const { data } = await client(k).request(
        "ndr?awb=" + encodeURIComponent(awb),
      );
      const event = data.find((e) => e.awb === awb);
      if (!event || event.status === "closed") return send({}, 404);
      const c = await add(event, k);
      await serial(c.id,async()=>{
        if (!c.evalId) {
          c.evalId=crypto.randomUUID();
          await save(c);
        }
      });
      return send({
        conversation_id: c.evalId,
        messages: c.muted ? [] : messages(c, 0).slice(0, 1),
      });
    }
    const match = path.match(
      /^\/api\/(ops|chat|eval\/conversations)\/([a-f0-9-]+)(\/messages)?$/,
    );
    const customer = match?.[1] === "chat";
    const link = customer && links.get(match[2]);
    if (customer && (!link || link.until <= Date.now())) return send({},404);
    const lookup = match?.[1] === "eval/conversations" ? evalIds.get(match[2]) : match?.[2];
    const c = cases.get(customer ? link.id : lookup);
    if (customer && post && typeof b.text==="string" && !stop(b.text)) {
      link.count = (link.count || 0)+1;
      if(link.count>30) return send({},429);
    }
    if (
      !c ||
      (ops && c.key !== workspace) ||
      (match[1] === "eval/conversations" && (!evaluation || !post || !match[3]))
    )
      return send({}, 404);
    if (!post)
      return send({
        ...info(c),
        simulated:simulations.has(c.key),
        ...(customer ? {id:match[2]} : {}),
        ...(ops ? { chatToken:chatLink(c), pendingWrite: Boolean(c.pending), proposal:c.draft?.action } : {}),
        events: ops ? c.events : c.events.filter((e) => e.role !== "system"),
      });
    const mode = ops ? b.mode : "customer";
    if (ops && mode === "scan") {
      if (!isAdmin) return send({},403);
      if (!["Delivered","RTO"].includes(b.result)) return send({},400);
      return await serial(c.id,async()=>{
        if (c.state !== "Rescued" || c.finalScan) return send({},409);
        c.finalScan = b.result;
        log(c,"system","Admin recorded carrier result · "+b.result);
        await save(c);
        return send({ok:true});
      });
    }
    if (ops && !["take", "release", "ops"].includes(mode)) return send({}, 400);
    if (
      !["take", "release"].includes(mode) &&
      (typeof b.text !== "string" || !b.text.trim() || b.text.length > 1500)
    )
      return send({}, 400);
    return send(
      await serial(c.id, async () => {
        const n = c.events.length;
        await handle(c, simulations.has(c.key) ? simulator : client(c.key), save, b.text?.trim(), mode);
        return { messages: messages(c, n) };
      }),
    );
  } catch (e) {
    send(
      { error: "Request could not be completed" },
      e instanceof SyntaxError ? 400 : e.status || 502,
    );
  }
}).listen(Number(env.PORT || 3090), password ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("Rescue desk listening"),
);
