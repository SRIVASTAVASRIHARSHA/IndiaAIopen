import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

async function launch(t, enabled, offline=false, dbDown=false) {
  const dir = mkdtempSync(join(tmpdir(), "relay-"));
  const fixture = join(dir, "fake.mjs");
  writeFileSync(
    fixture,
    `
 let writes=0
 globalThis.fetch=async(url,opts)=>{
 if(${offline} && url.endsWith('/sandbox/tenants'))return new Response('',{status:403})
 if(url.endsWith('/sandbox/tenants'))return Response.json({api_key:crypto.randomUUID()})
 if(url.includes('ndr?status=open'))return Response.json({data:[{awb:'TEST123',brand:'Test',customer:{preferred_language:'en'},address:{city:'Pune'},ndr_id:'N101',reason_code:'COD_NOT_READY'}]})
 if(url.endsWith('/sandbox/ndr')&&opts.headers['Idempotency-Key']){
 const b=JSON.parse(opts.body)
 return Response.json({awb:'DEMO123',brand:'Test',customer:{preferred_language:b.language},address:{city:'Pune'},ndr_id:'N102',reason_code:b.reason_code})
 }
 if(url.includes('ndr?awb=ABC123'))return Response.json({data:[{awb:'ABC123',brand:'Test',customer:{preferred_language:'en'},address:{city:'Pune'},ndr_id:'N101',reason_code:'COD_NOT_READY'}]})
 if(url.endsWith('/payment-mode')&&++writes===1)return Response.json({ok:true})
 return new Response('',{status:409})
 }`,
  );
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  probe.close();
  await once(probe, "close");
  const child = spawn(process.execPath, ["--import", fixture, "server.js"], {
    env: {
      PATH: process.env.PATH,
      PORT: String(port),
      ENABLE_EVAL: String(enabled),
      RENDER_GIT_COMMIT: "a".repeat(40),
      TMS_KEY: "demo",
      POLL: "false",
      DB_PATH: join(dir, "data.sqlite"),
      ...(dbDown ? {DATABASE_URL:"postgresql://localhost:1/relay"} : {}),
      OPS_PASSWORD: "test",
      DATA_SECRET: "unit",
    },
  });
  t.after(() => {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("startup failed");
    }),
  ]);
  return (path, body, auth = false) =>
    fetch("http://127.0.0.1:" + port + "/api/" + path, {
      headers: {
        "Content-Type": "application/json",
        ...(typeof auth==="string" ? {Cookie:auth} : auth
          ? {
              Authorization:
                "Basic " + Buffer.from("ops:test").toString("base64"),
            }
          : {}),
      },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
}
const path = "eval/conversations",
  start = { awb: "ABC123", tms_api_key: "demo" };
test("instant operators, private judge sessions, suspension, login and logout",async t=>{
  const api=await launch(t,false);
  const body={username:"tester",password:"test-password",role:"admin"};
  const signup=await api("auth/signup",body);
  const cookie=signup.headers.get("set-cookie").split(";")[0];
  assert.equal((await signup.json()).role,"operator");
  const own=(await (await api("ops/list",undefined,cookie)).json()).items[0];
  const judge=(await api("auth/judge",{})).headers.get("set-cookie").split(";")[0];
  assert.equal((await api("demo/users",undefined,judge)).status,403);
  assert.equal((await api("demo/"+own.id,undefined,judge)).status,404);
  const report=await (await api("demo/report",undefined,judge)).json();
  assert.equal(report.role,"judge");
  assert.equal((await api("ops/"+report.items[0].id,undefined,cookie)).status,404);
  assert.equal((await api("ops/"+report.items[0].id,undefined,true)).status,404);
  assert.equal((await api("auth/signup",body)).status,409);
  assert.equal((await api("ops/users",{username:"tester",role:"operator"},true)).status,200);
  assert.equal((await (await api("ops/list",undefined,cookie)).json()).role,"operator");
  for(const path of ["ops/users","ops/demo","ops/report"])
    assert.equal((await api(path,{},cookie)).status,403);
  await api("auth/logout",{},cookie);
  assert.equal((await api("ops/list",undefined,cookie)).status,401);
  const login=await api("auth/login",body);
  assert.equal(login.status,200);
  await api("ops/users",{username:"tester",role:"suspended"},true);
  assert.equal((await api("ops/list",undefined,login.headers.get("set-cookie").split(";")[0])).status,403);
});
test("public demo stays isolated alongside an authenticated administrator",async t=>{
  const api=await launch(t,false);
  const login=await api("auth/login",{username:"ops",password:"test"});
  const admin=login.headers.get("set-cookie").split(";")[0];
  const judge=(await api("auth/judge",{},admin)).headers.get("set-cookie").split(";")[0];
  const both=admin+"; "+judge;
  assert.equal((await api("admin/list",undefined,judge)).status,401);
  assert.equal((await api("ops/list",undefined,judge)).status,401);
  assert.equal((await api("demo/list",undefined,admin)).status,401);
  assert.equal((await (await api("admin/list",undefined,both)).json()).role,"admin");
  assert.equal((await (await api("demo/list",undefined,both)).json()).role,"judge");
  assert.equal((await api("auth/judge",{},both)).headers.has("set-cookie"),false);
});
test("eval flag off rejects start", async (t) => {
  const api = await launch(t, false);
  assert.equal((await api(path, start)).status, 404);
});
test("exact hooks, duplicate starts, concurrent confirmation and private ops", async (t) => {
  const api = await launch(t, true);
  const begin = async () => (await api(path, start)).json();
  const [a, b] = await Promise.all([begin(), begin()]);
  assert.equal(a.conversation_id, b.conversation_id);
  assert.match(a.messages[0].text, /online/);
  const message = async (text) =>
    (await api(path + "/" + a.conversation_id + "/messages", { text })).json();
  assert.match((await message("pay online")).messages[0].text, /confirm/);
  const results = await Promise.all([message("yes"), message("yes")]);
  assert.equal(results.flatMap((r) => r.messages).length, 1);
  assert.equal((await api("ops/list")).status, 401);
  const list = await (await api("ops/list", undefined, true))?.json();
  assert.equal(list.items[0].state, "Rescued");
  assert.doesNotMatch(JSON.stringify(list), /demo/);
});
test("demo shipments are authenticated, validated and added to the desk", async (t) => {
  const api = await launch(t, false);
  const body = {
    token: crypto.randomUUID(),
    reason: "ADDRESS_ISSUE",
    lang: "te",
  };
  assert.equal((await api("ops/demo", body)).status, 401);
  assert.equal(
    (await api("ops/demo", { ...body, lang: "invalid" }, true)).status,
    400,
  );
  const created = await (await api("ops/demo", body, true)).json();
  const list = await (await api("ops/list", undefined, true)).json();
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].id, created.id);
  assert.equal(list.items[0].lang, "te");
});
test("chat capabilities are scoped and carrier results are admin-only",async t=>{
  const api=await launch(t,true);
  const {conversation_id}=await (await api(path,start)).json();
  const [{id}]=(await (await api("ops/list",undefined,true)).json()).items;
  const {chatToken}=await (await api("ops/"+id,undefined,true)).json();
  assert.notEqual(chatToken,id);
  assert.equal((await api("chat/"+id)).status,404);
  assert.equal((await api("chat/"+conversation_id)).status,404);
  assert.equal((await api(path+"/"+id+"/messages",{text:"yes"})).status,404);
  const scan={mode:"scan",result:"Delivered"};
  assert.equal((await api("ops/"+id,scan,true)).status,409);
  for(const text of ["pay online","yes"]) assert.equal((await api("chat/"+chatToken,{text})).status,200);
  assert.equal((await api("ops/"+id,scan)).status,401);
  assert.equal((await api("ops/"+id,scan,true)).status,200);
  assert.equal((await api("ops/"+id,scan,true)).status,409);
  assert.equal((await (await api("ops/"+id,undefined,true)).json()).finalScan,"Delivered");
});

test("deployment probe checks build, guest isolation and evaluation flag", async t => {
  const {verify} = await import("../smoke.js");
  const api = await launch(t,true);
  const origin = (await api("admin/list")).url;
  assert.equal((await verify(origin,"a".repeat(40),true)).revision,"a".repeat(12));
  await assert.rejects(verify(origin,"b".repeat(40)), /revision mismatch/);
  const disabled = await launch(t,false);
  await assert.rejects(verify((await disabled("admin/list")).url), /conversations returned HTTP 404/);
});
test("sandbox outage isolates simulated judge actions from evaluator and admin",async t=>{
  const api=await launch(t,true,true);
  const guest=(await api("auth/judge",{})).headers.get("set-cookie").split(";")[0];
  const report=await (await api("demo/report",undefined,guest)).json();
  assert.equal(report.sync,"Simulation");
  const id=report.items[0].id;
  const detail=async()=> (await api("demo/"+id,undefined,guest)).json();
  const {chatToken}=await detail();
  for(const text of ["pay online","yes"]) await api("chat/"+chatToken,{text});
  const updated=await detail();
  assert.equal(updated.state,"Rescued");
  assert.ok(updated.events.some(e=>e.text.includes("Simulated locally")));
  assert.ok(!updated.events.some(e=>e.text.includes("TMS accepted")));
  assert.equal((await api("admin/"+id,undefined,true)).status,404);
  assert.equal((await api(path+"/"+id+"/messages",{text:"yes"})).status,404);
  assert.equal((await api(path,start)).status,200);
});

test("judge safeguards exercise the workflow without changing desk data", async t => {
  const api=await launch(t,false,true);
  assert.equal((await api("demo/safeguards",{})).status,401);
  const cookie=(await api("auth/judge",{})).headers.get("set-cookie").split(";")[0];
  const report=async()=> (await api("demo/report",undefined,cookie)).json();
  const before=await report();
  for(let i=0;i<2;i++) {
    const {results}=await (await api("demo/safeguards",{},cookie)).json();
    assert.equal(results.length,4);
    assert.ok(results.every(r=>r.passed));
    assert.equal(results[0].attempts.length,2);
    assert.equal(results[0].attempts[0].key,results[0].attempts[1].key);
    assert.equal(results[0].applied,1);
    assert.equal(results[3].outcome,"opt_out");
    assert.doesNotMatch(JSON.stringify(results),/chatToken|tms_api_key|Authorization/);
  }
  assert.deepEqual(await report(),before);
});

test("database outage preserves guest demo and blocks unsaved operational writes",async t=>{
  const api=await launch(t,true,true,true);
  const session=await api("auth/judge",{});
  assert.equal(session.status,200);
  const health=await (await fetch(new URL("/health",session.url))).json();
  assert.equal(health.storage,"guest-only");
  assert.equal((await fetch(new URL("/ready",session.url))).status,503);
  const guest=session.headers.get("set-cookie").split(";")[0];
  const report=await (await api("demo/report",undefined,guest)).json();
  assert.equal(report.sync,"Simulation");
  const detail=await (await api("demo/"+report.items[0].id,undefined,guest)).json();
  for(const text of ["pay online","yes"])
    assert.equal((await api("chat/"+detail.chatToken,{text})).status,200);
  assert.equal((await api(path,start)).status,503);
  assert.equal((await api("auth/signup",{})).status,503);
  assert.equal((await api("admin/list",undefined,true)).status,503);
});

test("operator login survives failed provisioning without sharing practice cases",async t=>{
  const api=await launch(t,true,true);
  const credentials={username:"practiceuser",password:crypto.randomUUID()};
  const signup=await api("auth/signup",credentials);
  const cookie=signup.headers.get("set-cookie").split(";")[0];
  const report=await (await api("ops/list",undefined,cookie)).json();
  assert.equal(report.sync,"Simulation");
  assert.equal(report.role,"operator");
  assert.equal((await api("admin/list",undefined,cookie)).status,401);
  assert.equal((await api("ops/report",undefined,cookie)).status,403);
  await api("auth/logout",{},cookie);
  const login=await api("auth/login",credentials);
  const renewed=login.headers.get("set-cookie").split(";")[0];
  assert.equal((await api("ops/"+report.items[0].id,undefined,renewed)).status,404);
  assert.equal((await api("ops/list",undefined,renewed)).status,200);
});
