import { start, handle, log } from "./workflow.js";
import { client } from "./tms.js";

// All input is synthetic. The transport never connects to a carrier.
export async function runSafeguards() {
  const results = [];
  const later = new Date(Date.now()+19800000).getUTCDay() === 6;
  const day = later ? "Day after tomorrow" : "Tomorrow";
  const scenarios = [
    ["Lost response", "A booking succeeds, but the carrier response is lost.",
      [day+" morning","Yes","Yes"], "reattempt", "Two attempts share one key. Only one booking is applied."],
    ["Change of mind", "The customer corrects the proposed time before confirming.",
      [day+" morning",day+" evening","Yes"], "reattempt", "Only the corrected evening slot is booked."],
    ["Invalid PIN", "The first PIN is outside the simulated service area.",
      ["House 15, Park St, near Clock Tower, 999999","110001","Yes"], "address_update", "Only the corrected address passes the coverage check."],
    ["STOP", "The customer opts out while a booking is awaiting approval.",
      [day+" morning","STOP","Yes"], "opt_out", "Only the opt-out is recorded. No booking or later reply."],
  ];
  for (const [index,[title,description,turns,expected,rule]] of scenarios.entries()) {
    const c = start({awb:"TEST100"+index, ndr_id:"trial"+index, brand:"Relay Demo",
      reason_code:index===2?"ADDRESS_ISSUE":"CUSTOMER_NOT_REACHABLE",attempt_no:1,
      customer:{preferred_language:"en"},address:{city:"Delhi"},attempted_at:new Date().toISOString()},"fixture");
    const applied = new Map(), attempts = [], pins = [];
    const transport = async (url, options) => {
      if (options.method === "GET") {
        const pin = url.split("/").pop();
        pins.push(pin);
        return Response.json({valid:true,serviceable:pin==="110001"});
      }
      const key = options.headers["Idempotency-Key"];
      const duplicate = applied.has(key);
      attempts.push({action:url.split("/").pop(),key:key.slice(0,12),duplicate});
      if (!duplicate) applied.set(key,JSON.parse(options.body));
      if (index===0 && attempts.length===1) {
        log(c,"system","Mock carrier saved the booking. Response dropped.");
        throw Error("Simulated lost response");
      }
      if (duplicate) log(c,"system","Mock carrier recognized the original key. No second booking.");
      return Response.json({ok:true});
    };
    const api = client("trial",transport,async()=>{},new Map());
    api.simulated = true;
    const writes = [];
    for (const turn of turns) {
      await handle(c,api,async()=>{},turn,"customer");
      writes.push(attempts.length);
    }
    const data = [...applied.values()][0];
    const passed = c.outcome===expected && applied.size===1 && writes[0]===0 &&
      attempts[0]?.key?.length===12 && [
        writes.join()==="0,2,2" && attempts[1]?.duplicate && data.slot==="morning",
        writes.join()==="0,0,1" && data.slot==="evening",
        writes.join()==="0,0,1" && pins.join()==="999999,110001" && data.pincode==="110001",
        writes.join()==="0,1,1" && c.muted && !c.events.slice(c.events.findIndex(e=>e.text==="STOP")+1).some(e=>e.role==="agent"),
      ][index];
    results.push({title,description,rule,passed:Boolean(passed),attempts,applied:applied.size,
      outcome:c.outcome,events:c.events.map(({role,text})=>({role,text}))});
  }
  return {source:"Synthetic conversations with a mock carrier",runAt:new Date().toISOString(),results};
}
