import assert from "node:assert/strict";
import test from "node:test";
import {handle, log, tick} from "../workflow.js";
import {dispatch} from "../voice.js";
const env={VOICE_CONSENT:"true",VOICE_AWB:"fixture",VOICE_TO:"+12025550111",VOICE_FROM:"+12025550112",
  TWILIO_ACCOUNT_SID:"AC"+"0".repeat(32),TWILIO_AUTH_TOKEN:"fixture"};
const fresh=()=>({awb:"fixture",reminded:1,state:"Human"});
test("voice requires configured consent, exact shipment and no response",async()=>{
  let calls=0;
  for (const patch of [{responded:true},{muted:true},{reminded:0},{state:"Active"},{awb:"wrong"},{voice:"reserved"}])
    await dispatch({...fresh(),...patch},env,()=>{},()=>calls++);
  await dispatch(fresh(),{...env,VOICE_CONSENT:"false"},()=>{},()=>calls++);
  assert.equal(calls,0);
});
test("voice persists before sending, never replays unknown results and omits PII",async()=>{
  for(const result of ["unknown","provider accepted","provider rejected"]){
    const c=fresh(),steps=[];
    const send=()=>dispatch(c,env,()=>steps.push(c.voice),async(url,opts)=>{
      steps.push(opts.body.get("Twiml"));
      if(result==="unknown")throw Error();
      return {ok:result==="provider accepted",status:result==="provider accepted"?201:400};
    });
    assert.ok((await send()).startsWith(result));
    await send();
    assert.equal(steps.length,2);
    assert.equal(steps[0],"reserved");
    assert.match(steps[1],/<Say>/);
    assert.doesNotMatch(steps[1],/fixture|1202555/);
  }
});
test("ambiguous provider responses survive restart without duplicate calls", async () => {
  for (const status of [408, 500, 502, 504]) {
    const c = fresh();
    let reservation, calls = 0;
    const provider = async () => {
      calls++;
      return {ok:false, status};
    };
    await dispatch(c, env, data => { reservation = structuredClone(data); }, provider);
    assert.match(c.voice, /^unknown/);
    await dispatch(reservation, env, () => {}, provider);
    assert.equal(calls, 1);
  }
});

test("a failed reservation never reaches the phone provider", async () => {
  let calls = 0;
  await assert.rejects(dispatch(fresh(), env, async () => { throw Error("offline"); }, () => calls++), /offline/);
  assert.equal(calls, 0);
});

test("voice timeline entries allow late replies until a person takes over", async () => {
  for (const mode of ["none", "take", "ops"]) {
    const c = { ...fresh(), state:"Active", started:1, events:[], lang:"en", brand:"Pilot" };
    assert.ok(tick(c, 100, 10));
    const save = () => {};
    const status = await dispatch(c, env, save, async () => ({ok:true,status:201}));
    log(c, "system", "Voice · " + status);
    const restored = structuredClone(c);
    if (mode !== "none") await handle(restored, {}, save, "How can I help?", mode);
    await handle(restored, {}, save, "morning", "customer");
    assert.equal(restored.state, mode === "none" ? "Active" : "Human");
    assert.equal(restored.events.at(-1).role, mode === "none" ? "agent" : "customer");
    assert.equal(restored.pending, undefined);
  }
});
