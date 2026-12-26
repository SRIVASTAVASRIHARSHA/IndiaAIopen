import test from "node:test";
import assert from "node:assert/strict";
import { decide, day, valid } from "../agent.js";
import { start, handle, tick, commit } from "../workflow.js";
import { client } from "../tms.js";
import { storage, codec } from "../storage.js";
const now = Date.parse("2026-12-21T10:00:00Z");
const fresh = () =>
  start(
    {
      ndr_id: "N1",
      awb: "A12345",
      brand: "Pilot",
      reason_code: "CUSTOMER_NOT_REACHABLE",
      attempt_no: 1,
      customer: { preferred_language: "en", phone: "9999999999" },
      address: { city: "Delhi", line1: "secret road" },
    },
    "private",
  );
const yes = async () => true;
const noop = () => {};
test("calendar follows IST, rejects Sunday and day four", () => {
  assert.equal(day(0, Date.parse("2026-12-21T18:35:00Z")), "2026-12-22");
  assert.ok(valid("2026-12-24", now));
  assert.ok(!valid("2026-12-25", now));
  assert.ok(!valid("2026-12-27", now + 4 * 86400000));
});
for (const [request, confirm, slot, offset] of [
  ["Could you try tomorrow morning?", "yes", "morning", 1],
  ["kal shaam ko aana", "haan", "evening", 1],
  ["परसों दोपहर", "हाँ", "afternoon", 2],
  ["நாளை காலை", "ஆம்", "morning", 1],
])
  test("confirm in customer language · " + request, async () => {
    const c = fresh();
    assert.equal((await decide(c, request, yes, now)).kind, "confirm");
    const r = await decide(c, confirm, yes, now);
    assert.equal(r.write, "reattempt");
    assert.equal(r.data.slot, slot);
    assert.equal(r.data.date, day(offset, now));
  });
test("corrections replace draft and stale confirmations expire", async () => {
  const c = fresh();
  for (const t of ["tomorrow", "morning", "actually evening"])
    await decide(c, t, yes, now);
  assert.equal(c.draft.data.slot, "evening");
  assert.equal(
    (await decide(c, "yes", yes, now + 3 * 86400000)).kind,
    "invalid",
  );
});
test("address retains fields after serviceability rejection", async () => {
  const c = fresh();
  assert.equal(
    (
      await decide(
        c,
        "House 15, Park St, near Clock Tower, 999999",
        async () => false,
      )
    ).kind,
    "pin",
  );
  assert.equal((await decide(c, "110001", yes)).kind, "confirm");
  assert.deepEqual((await decide(c, "yes", yes)).data, {
    city: "Delhi",
    line1: "House 15, Park St",
    landmark: "Clock Tower",
    pincode: "110001",
  });
});
test("late reply after automatic assignment resumes without booking", async () => {
  const c = fresh();
  c.reason = "CUSTOMER_REFUSED";
  tick(c, c.started + 10, 10);
  tick(c, c.started + 20, 10);
  await handle(c, {}, noop, "yes");
  assert.equal(c.state, "Active");
  assert.equal(c.events.at(-1).role, "agent");
  assert.match(c.events.at(-1).text, /slot/);
  assert.equal(c.pending, undefined);
});
test("manual takeover stays silent and release prompts for fresh instructions", async () => {
  const c = fresh();
  await handle(c, {}, noop, "", "take");
  await handle(c, {}, noop, "yes");
  assert.equal(c.events.at(-1).role, "customer");
  await handle(c, {}, noop, "", "release");
  assert.equal(c.events.at(-1).role, "agent");
});
test("one reminder and then human review", () => {
  const c = fresh();
  for (const dt of [5, 10, 11, 20, 30]) tick(c, c.started + dt, 10);
  assert.equal(c.events.filter((e) => e.role === "agent").length, 2);
  assert.equal(c.state, "Human");
});
test("human owns chat until released, STOP overrides ownership and future contact", async () => {
  const c = fresh(),
    writes = [];
  const send = (t, m) =>
    handle(c, { request: async (p) => writes.push(p) }, noop, t, m);
  await send("", "take");
  await send("tomorrow morning");
  assert.equal(c.draft, undefined);
  await assert.rejects(send("Free delivery", "ops"));
  await send("STOP");
  const n = c.events.length;
  await send("hello");
  await send("hi", "ops");
  await send("STOP");
  assert.equal(c.events.length, n);
  assert.deepEqual(writes, ["shipments/A12345/opt-out"]);
});
test("transport loses successful write response, retries reuse one key", async () => {
  const c = fresh(),
    effects = new Set(),
    calls = [];
  const api = client(
    "lost",
    async (url, options) => {
      const id = options.headers["Idempotency-Key"];
      calls.push(id);
      effects.add(id);
      if (calls.length === 1) throw Error("connection reset");
      if (calls.length === 2) return new Response("", { status: 500 });
      return Response.json({ ok: true });
    },
    noop,
  );
  let snapshot;
  const save = (c) => {
    if (c.pending) snapshot = structuredClone(c);
  };
  for (const t of ["pay online", "yes", "yes"]) await handle(c, api, save, t);
  assert.equal(calls.length, 3);
  assert.equal(c.state, "Rescued");
  await commit(snapshot, api, noop);
  assert.equal(effects.size, 1);
  assert.ok(calls[0]);
});
test("TMS errors never produce false success", async () => {
  const c = fresh();
  for (const text of ["return it", "yes"])
    await handle(
      c,
      {
        request: async () => {
          throw Error();
        },
      },
      noop,
      text,
    );
  assert.equal(c.state, "Human");
  assert.equal(c.pending.write, "rto");
  assert.ok(!c.finished);
});
test("pagination reads until null", async () => {
  const api = client("pages", async (url) => {
    const page = Number(new URL(url).searchParams.get("page"));
    return Response.json({ data: [page], next_page: page === 1 ? 2 : null });
  });
  assert.deepEqual(await Array.fromAsync(api.pages()), [[1], [2]]);
});
test("local classifier, brand policy and promise guard", async () => {
  const c = fresh();
  assert.equal((await decide(c, "pay digitally please", yes)).kind, "confirm");
  assert.equal(
    (await decide(c, "how about a discount?", yes)).kind,
    "no_promise",
  );
  assert.ok(!c.draft);
  c.allowed = ["reattempt"];
  assert.equal((await decide(c, "pay online", yes)).kind, "ops");
});
test("private storage roundtrip and authentication", async () => {
  const c = fresh(),
    box = codec("test-only");
  assert.doesNotMatch(JSON.stringify(c), /9999999999|secret road/);
  const raw = box.encode(c);
  assert.deepEqual(box.decode(raw), JSON.parse(JSON.stringify(c)));
  assert.throws(() => codec("other").decode(raw));
  const db = await storage({ DB_PATH: ":memory:", DATA_SECRET: "test" });
  await db.write(c.id, "test", c);
  await db.write(c.id, "test", c);
});
test("Telugu proposals, corrections, confirmation and consent", async () => {
  const c = fresh();
  const ask = (text) => decide(c, text, yes, now);
  assert.match((await ask("రేపు సాయంత్రం పంపండి")).text, /సాయంత్రం/);
  assert.match((await ask("ఉదయం")).text, /ఉదయం/);
  assert.equal((await ask("అవును")).data.slot, "morning");
  assert.equal((await ask("డిస్కౌంట్ ఇస్తారా")).kind, "no_promise");
  assert.equal((await ask("సందేశాలు ఆపండి")).write, "opt_out");
});
test("ambiguous corrections clear the previous proposal", async () => {
  for (const text of ["not tomorrow morning, tomorrow evening", "कल सुबह नहीं, शाम को", "நாளை காலை வேண்டாம், மாலை வேண்டும்", "kal subah nahi, shaam ko"]) {
    const c = fresh();
    await decide(c, "tomorrow morning", yes, now);
    assert.ok(c.draft);
    const result = await decide(c, text, yes, now);
    assert.ok(result.text);
    assert.equal(c.draft, undefined);
    assert.equal((await decide(c, "yes", yes, now)).write, undefined);
  }
});
test("payment disputes and polite opt-outs", async () => {
  const c = fresh();
  await decide(c, "I already paid online", yes, now);
  assert.equal(c.state, "Human");
  assert.equal((await decide(c, "Please STOP", yes, now)).write, "opt_out");
});
test("negated cancellations preserve explicit retry instructions in five languages", async () => {
  for (const text of [
    "I do not want to cancel, deliver tomorrow morning",
    "cancel mat karo kal subah",
    "वापस मत भेजो कल सुबह",
    "ரத்து செய்ய வேண்டாம், நாளை காலை",
    "రద్దు చేయకండి రేపు ఉదయం",
  ]) {
    const c = fresh();
    assert.equal((await decide(c, text, yes, now)).kind, "confirm", text);
    assert.equal(c.draft.action, "reattempt", text);
    assert.equal(c.draft.data.slot, "morning");
    assert.equal(c.draft.data.date, "2026-12-22");
  }
});
test("rejecting a time or payment option clears stale proposals without returning the order", async () => {
  for (const text of ["not tomorrow morning", "subah nahi", "सुबह नहीं", "காலை வேண்டாம்", "ఉదయం వద్దు", "UPI nahi", "ऑनलाइन नहीं", "ஆன்லைனில் வேண்டாம்", "యూపీఐ వద్దు"]) {
    const c = fresh();
    await decide(c, "tomorrow morning", yes, now);
    assert.ok(c.draft);
    assert.equal((await decide(c, text, yes, now)).kind, "slot", text);
    assert.equal(c.when, undefined);
    assert.equal(c.draft, undefined);
    assert.equal((await decide(c, "yes", yes, now)).write, undefined);
  }
});
test("guest deadline ends retries during a long rate-limit wait", async () => {
  const deadline = new AbortController();
  let calls = 0;
  const api = client("deadline-test", async () => {
    calls++;
    return new Response("", {status:429, headers:{"Retry-After":"60"}});
  });
  await assert.rejects(api.request("sandbox/tenants", {}, "fixture", () => deadline.abort(), deadline.signal), {name:"AbortError"});
  assert.equal(calls, 1);
});

test("lost acknowledgements require exact carrier shipment and slot before recovery",async()=>{
  const date=day(new Date(day(1)).getUTCDay()===0?2:1);
  for (const change of [{},{awb:"unrelated"},{next_attempt:{date,slot:"evening"}},{status:"NDR"}]) {
    const c=fresh();
    const data={date,slot:"morning"};
    c.pending={write:"reattempt",data};
    c.draft={action:"reattempt",data};
    let posts=0;
    const api={request:async (path,body)=>{
      if(body){posts++;throw Error("lost");}
      assert.equal(path,"shipments/"+c.awb);
      return {awb:c.awb,status:"REATTEMPT_SCHEDULED",next_attempt:data,...change};
    }};
    await commit(c,api,noop);
    if(Object.keys(change).length) {
      assert.equal(c.state,"Human");
      assert.ok(c.pending);
      await commit(c,{request:async(_,body)=>{
        if(body)posts++;
        return {awb:c.awb,status:"REATTEMPT_SCHEDULED",next_attempt:data};
      }},noop);
    }
    assert.equal(c.state,"Rescued");
    assert.equal(c.pending,undefined);
    assert.equal(posts,1);
  }
});
test("outage retries never book a stale date",async()=>{
  const c=fresh();
  c.retry=1;
  c.pending={write:"reattempt",data:{date:"2000-01-01",slot:"morning"}};
  let writes=0;
  await commit(c,{request:async(_,body)=>{if(body) writes++;return {awb:c.awb,status:"NDR"};}},noop);
  assert.equal(c.state,"Human");
  assert.equal(writes,0);
  assert.equal(c.pending,undefined);
});
