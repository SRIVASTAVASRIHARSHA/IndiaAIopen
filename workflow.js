import { say, opening } from "./copy.js";
import { decide, stop, summary, restricted, valid } from "./agent.js";
import { createHash, randomUUID } from "node:crypto";
export const hash = (x) => createHash("sha256").update(x).digest("hex");
export function log(c, role, text) {
  c.events.push({ role, text, at: Date.now() });
  c.updated = Date.now();
}
export function start(e, key, config = {}) {
  const c = {
    id: randomUUID(),
    key,
    awb: e.awb,
    ndr: e.ndr_id,
    brand: e.brand,
    reason: e.reason_code,
    city: e.address.city,
    lang: e.customer.preferred_language || config.language || "en",
    allowed: config.allowed,
    attempt: e.attempt_no,
    started: Date.now(),
    events: [],
    state: "Active",
  };
  log(c, "system", "NDR received · " + e.attempted_at);
  log(c, "agent", (config.greeting ? config.greeting + " " : "") + opening(c));
  return c;
}
export function tick(c, now, delay) {
  if (c.state !== "Active" || c.responded || now - c.started < delay)
    return false;
  if (!c.reminded) {
    c.reminded = now;
    log(c, "agent", say(c, "reminder"));
    return true;
  }
  if (now - c.reminded < delay) return false;
  c.state = "Human";
  c.awaitingLateReply = true;
  log(c, "system", timeoutAssignment);
  return true;
}
const routes = {
  reattempt: "reattempt",
  address_update: "address",
  prepaid: "payment-mode",
  rto: "rto",
  opt_out: "opt-out",
};
// A successful write may lose every acknowledgement. Match the requested
// effect on the same shipment before recording a recovery.
async function verified(c, api) {
  if (api.simulated) return false;
  const {write,data} = c.pending;
  try {
    const s = await api.request("shipments/"+encodeURIComponent(c.awb),
      undefined,undefined,undefined,AbortSignal.timeout(4500));
    if (!s || s.awb !== c.awb) return false;
    switch (write) {
      case "reattempt": return s.status==="REATTEMPT_SCHEDULED" &&
        s.next_attempt?.date===data.date && s.next_attempt?.slot===data.slot;
      case "rto": return s.status==="RTO_CONFIRMED";
      case "opt_out": return s.opted_out===true;
      case "prepaid": return s.payment_mode?.toLowerCase()==="prepaid";
      case "address_update": return ["line1","city","pincode","landmark"].every(k=>
        !!data[k] && String(s.address?.[k])===String(data[k]));
      default: return false;
    }
  } catch { return false; }
}
export async function commit(c, api, save) {
  const { write, data } = c.pending;
  const id = hash([c.ndr, c.awb, write, JSON.stringify(data)].join("|"));
  const silent = write === "opt_out" || c.muted;
  let recovered = Boolean(c.retry) && await verified(c,api);
  if (!recovered && c.retry && write==="reattempt" && !valid(data.date,Date.now())) {
    delete c.pending;
    delete c.retry;
    delete c.draft;
    delete c.when;
    c.state = "Human";
    log(c,"system","Slot expired during outage · check carrier before arranging a new attempt");
    await save(c);
    return;
  }
  if (!recovered) {
    try {
      await api.request(
        "shipments/" + encodeURIComponent(c.awb) + "/" + routes[write], data, id,
        status => log(c, "system", "TMS retry · " + (status || "connection lost")),
      );
    } catch (e) {
      recovered = (!e.status || e.status===409) && await verified(c,api);
      if (!recovered) {
        c.state = silent ? "Opted out" : "Human";
        log(c,"system", e.status ? "Rejected by TMS · " + e.status
          : "Write uncertain · retry with same key");
        if (e.status) delete c.pending;
        else c.retry = Date.now() + 120000;
        if (!silent && !c.warned) {
          log(c, "agent", say(c, "ops"));
          c.warned = true;
        }
        await save(c);
        return;
      }
    }
  }
  if (recovered) log(c,"system","Confirmed by matching the carrier shipment record");
  delete c.retry;
  delete c.pending;
  c.state = silent ? "Opted out" : write === "rto" ? "Returned" : "Rescued";
  c.outcome = write;
  c.finished = Date.now();
  log(c, "system", (api.simulated ? "Simulated locally · " : "TMS accepted · ") + routes[write]);
  if (!silent) log(c, "agent", say(c, "done") + " " + summary(c));
  await save(c);
}
const timeoutAssignment = "No response after reminder · assigned to desk";
export async function handle(c, api, save, text, mode) {
  if (c.muted) return;
  if (mode === "take" || mode === "release") {
    if (!["Active", "Human"].includes(c.state) || c.pending) return;
    const unanswered = c.events.at(-1)?.role === "customer";
    delete c.draft;
    delete c.when;
    delete c.addr;
    delete c.awaitingLateReply;
    c.state = mode === "take" ? "Human" : "Active";
    log(
      c,
      "system",
      mode === "take" ? "Desk took control" : "Automation resumed",
    );
    if (mode === "release" && unanswered)
      log(c, "agent", opening(c));
    await save(c);
    return;
  }
  if (mode === "ops") {
    if (c.state !== "Human" || restricted.test(text) || c.pending)
      throw Object.assign(Error(), { status: 409 });
    delete c.awaitingLateReply;
    log(c, "ops", text);
    await save(c);
    return;
  }
  if (!stop(text) && !["Active", "Human"].includes(c.state)) return;
  const last = c.events.at(-1);
  if (c.state === "Human" && !c.pending && !stop(text) &&
      (c.awaitingLateReply || (last?.role === "system" && last.text === timeoutAssignment))) {
    // Voice events can follow the assignment. Only an operator can claim it.
    delete c.awaitingLateReply;
    c.state = "Active";
    log(c, "system", "Late customer reply · automation resumed");
  }
  log(c, "customer", text);
  c.responded = true;
  let r;
  try {
    r = await decide(c, text, async (pin) => {
      const p = await api.request("pincodes/" + pin);
      log(
        c,
        "system",
        "Serviceability · " + (p.serviceable ? "available" : "unavailable"),
      );
      return p.valid !== false && p.serviceable === true;
    });
  } catch {
    c.state = "Human";
    log(c, "system", "PIN lookup failed");
    r = { text: say(c, "ops") };
  }
  if (r.write) {
    if (r.write === "opt_out") c.muted = true;
    c.pending = r;
    c.state = "Writing";
    log(c, "system", "Requested · " + r.write);
    await save(c);
    await commit(c, api, save);
  } else {
    if (r.text) log(c, "agent", r.text);
    await save(c);
  }
}
