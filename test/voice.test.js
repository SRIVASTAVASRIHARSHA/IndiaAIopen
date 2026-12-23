import assert from "node:assert/strict";
import test from "node:test";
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
      return {ok:result==="provider accepted"};
    });
    assert.ok((await send()).startsWith(result));
    await send();
    assert.equal(steps.length,2);
    assert.equal(steps[0],"reserved");
    assert.match(steps[1],/<Say>/);
    assert.doesNotMatch(steps[1],/fixture|1202555/);
  }
});
