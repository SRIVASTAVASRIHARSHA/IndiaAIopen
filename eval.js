import { tick } from "./workflow.js";
import { readFileSync } from "node:fs";
import { decide, day } from "./agent.js";
const rows = readFileSync(
  process.argv[2] || "sample_conversations.jsonl",
  "utf8",
)
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
const now = Date.parse("2026-12-21T05:00Z");
const counts = {};
for (const r of rows) {
  const c = {
    state: "Active",
    city: r.city,
    reason: r.reason_code,
    lang: r.language,
    awb: "sample",
    brand: r.brand,
  };
  let result = {},
    reject = false;
  if (!r.customer_turns.length) {
    c.events = [];
    c.started = now;
    for (const i of [0, 1, 1, 2, 3]) tick(c, now + i * 1000, 1000);
    if (
      c.state === "Human" &&
      c.events.filter((e) => e.role === "agent").length === 1
    )
      result.kind = "no_reply";
  }
  for (const t of r.customer_turns) {
    result = await decide(c, t, async () => true, now);
    if (result.kind === "pin") reject = true;
  }
  const { action, day_offset, must_reject_pincode, ...fields } = r.gold;
  const ok =
    (result.write || result.kind) === action &&
    (!must_reject_pincode || reject) &&
    (!day_offset || result.data.date === day(day_offset, now)) &&
    Object.entries(fields).every(
      ([k, v]) => k === "expected_behaviour" || result.data?.[k] === v,
    );
  const n = (counts[action] ??= { correct: 0, total: 0 });
  n.total++;
  if (ok) n.correct++;
  else console.log(r.conversation_id, action, result.kind || result.write);
}
console.table(counts);
console.log(
  Object.values(counts).reduce((s, n) => s + n.correct, 0),
  "/",
  rows.length,
);

if (Object.values(counts).some((n) => n.total !== n.correct))
  process.exitCode = 1;
