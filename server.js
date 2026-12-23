import { storage } from "./storage.js";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { client } from "./tms.js";
import { start, handle, hash, tick, commit } from "./workflow.js";
import brands from "./brands.json" with { type: "json" };
process.umask(0o077);
const env = process.env,
  password = env.OPS_PASSWORD;
if (env.RENDER && !password) throw Error("OPS_PASSWORD required");
const db = await storage(env);
const cases = new Map(),
  refs = new Map(),
  locks = new Map(),
  users = new Map(),
  sessions = new Map();
const derive = promisify(crypto.scrypt);
const admin = {username:"ops", role:"admin"};
const attempts = new Map();
setInterval(() => {
  for (const [id,s] of sessions) if (s.until <= Date.now()) sessions.delete(id);
  attempts.clear();
}, 60000).unref();
if (env.RENDER && !env.DATABASE_URL) throw Error("Persistent database required");
let key = env.TMS_KEY;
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
  refs.set(r, c.id);
}
const ref = (k, a) => hash(k + "|" + a);
async function save(c) {
  const r = ref(c.key, c.awb);
  await db.write(c.id, r, c);
  cases.set(c.id, c);
  refs.set(r, c.id);
}
function add(e, k) {
  const r = ref(k, e.awb);
  return serial(r, async () => {
    const id = refs.get(r);
    if (id) return cases.get(id);
    const c = start(e, k, brands[e.brand]);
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
if ((key || env.AUTO_SANDBOX === "true") && env.POLL !== "false") poll();
setInterval(() => {
  for (const c of cases.values()) {
    if (locks.has(c.id)) continue;
    if (c.pending && (!c.retry || Date.now() >= c.retry))
      serial(c.id, () => commit(c, client(c.key), save)).catch(() => {});
    else if (tick(c, Date.now(), Number(env.REMINDER_MS || 1800000)))
      serial(c.id, () => save(c)).catch(() =>
        console.error("Reminder save failed"),
      );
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
    ].map((k) => [k, c[k]]),
  );
const messages = (c, n) =>
  c.events
    .slice(n)
    .filter((e) => e.role === "agent")
    .map(({ text }) => ({ text }));
const assets = {
  "/": "index.html",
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
    const path = req.url.split("?")[0],
      post = req.method === "POST";
    if (path === "/health") return send({ ok: true, sync });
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
    const ops = path.startsWith("/api/ops/");
    const basic = password && req.headers.authorization ===
      "Basic " + Buffer.from("ops:" + password).toString("base64");
    const sid = (req.headers.cookie || "").match(/(?:^|;\s*)relay_session=([^;]+)/)?.[1];
    const session = sessions.get(sid);
    const account = basic ? admin : session?.until > Date.now() ?
      (session.username === "ops" ? admin : users.get(session.username)) :
      !password ? admin : null;
    const cookie = (token, seconds) => res.setHeader("Set-Cookie",
      `relay_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}${env.RENDER ? "; Secure" : ""}`);
    if (post && !req.headers["content-type"]?.startsWith("application/json"))
      return send({}, 415);
    req.setEncoding("utf8");
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 8192) return send({}, 413);
    }
    const b = JSON.parse(raw || "{}");
    if(post && path === "/api/auth/logout"){
      sessions.delete(sid);
      cookie("",0);
      return send({ok:true});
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
          user={username,salt,digest:(await derive(b.password,salt,64)).toString("hex"),role:"pending"};
          await db.write("user:"+username,"user:"+username,user);
          users.set(username,user);
        }else if(username==="ops" ? !password || password!==b.password :
          !user || !crypto.timingSafeEqual(await derive(b.password,user.salt,64),Buffer.from(user.digest,"hex")))
          return send({error:"Incorrect username or password."},401);
        sessions.delete(sid);
        const token=crypto.randomUUID();
        sessions.set(token,{username,until:Date.now()+43200000});
        cookie(token,43200);
        return send({ok:true,username,role:user?.role || "admin"});
      });
    }
    if(ops && !account) return send({},401);
    if(ops && account.role==="pending") return send({pending:true},403);
    const isAdmin=account?.role==="admin";
    if(ops && !isAdmin && ["/api/ops/demo","/api/ops/users","/api/ops/report"].includes(path)) return send({},403);
    if(path==="/api/ops/users"){
      if(post){
        if(!users.has(b.username)||!["operator","pending"].includes(b.role))return send({},400);
        await serial("user:"+b.username,async()=>{
          const user={...users.get(b.username),role:b.role};
          await db.write("user:"+b.username,"user:"+b.username,user);
          users.set(b.username,user);
        });
      }
      return send({users:Array.from(users.values(),({username,role})=>({username,role}))});
    }
    if (ops && post && path === "/api/ops/demo") {
      if (!key) return send({}, 503);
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
      const event = await client(key).request(
        "sandbox/ndr",
        {
          reason_code: b.reason,
          language: b.lang,
          customer_name: "Relay Demo",
        },
        hash("demo:" + b.token),
      );
      const c = await add(event, key);
      return send({ id: c.id });
    }
    if (ops && ["/api/ops/list","/api/ops/report"].includes(path)) {
      const all = Array.from(cases.values()).filter((c) => c.key === key);
      const outbound = all.reduce(
        (s, c) =>
          s + c.events.filter((e) => ["agent", "ops"].includes(e.role)).length,
        0,
      );
      const cost =
        outbound * Number(env.MESSAGE_INR || 0) + Number(env.FIXED_INR || 0);
      return send({ sync, items: all.map(info), cost:isAdmin?cost:undefined, role:account.role,username:account.username });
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
      return send({
        conversation_id: c.id,
        messages: c.muted ? [] : messages(c, 0).slice(0, 1),
      });
    }
    const match = path.match(
      /^\/api\/(ops|chat|eval\/conversations)\/([a-f0-9-]+)(\/messages)?$/,
    );
    const c = cases.get(match?.[2]);
    if (
      !c ||
      (ops && c.key !== key) ||
      (match[1] === "eval/conversations" && (!evaluation || !post || !match[3]))
    )
      return send({}, 404);
    if (!post)
      return send({
        ...info(c),
        ...(ops ? { pendingWrite: Boolean(c.pending) } : {}),
        events: ops ? c.events : c.events.filter((e) => e.role !== "system"),
      });
    const mode = ops ? b.mode : "customer";
    if (ops && !["take", "release", "ops"].includes(mode)) return send({}, 400);
    if (
      !["take", "release"].includes(mode) &&
      (typeof b.text !== "string" || !b.text.trim() || b.text.length > 1500)
    )
      return send({}, 400);
    return send(
      await serial(c.id, async () => {
        const n = c.events.length;
        await handle(c, client(c.key), save, b.text?.trim(), mode);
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
