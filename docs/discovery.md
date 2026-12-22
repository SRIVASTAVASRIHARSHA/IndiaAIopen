# Dellivery NDR pilot · Discovery note

## Who needs what

A COD buyer who missed the driver wants a clear next step in their own language. The courier needs one authoritative route instruction. Fatima’s 40-person desk in Gurugram needs to see context and intervene without competing with the bot. Ritu and the brands need fewer paid returns without new customer complaints. Karan owns the TMS contract and duplicate-booking risk.

Today about 18% of COD orders fail at first attempt. A spreadsheet becomes a call queue. Staff reach about 35%, often after the return decision, and each RTO costs ₹150–200. The reported 31% pilot RTO baseline needs its cohort and maturity window confirmed before comparison. First-attempt failure and eventual RTO measure different events.

## Five-day cut

1. Reconcile the brief with the kickoff. Inspect time zones, sample language, errors and duplicates. Agree with the desk on the escalation queue.
2. Poll the paginated feed because webhooks can drop events. Start one web conversation per tenant and shipment, prioritizing the 30-minute contact goal.
3. Capture one explicit decision. For address changes require house, landmark and serviceable PIN. Offer only valid IST slots. Ask once before a return and let the TMS handle payment links.
4. Record proposed and accepted actions separately. Give operators live history, takeover and release. Remind a silent customer once after 30 minutes and assign to the desk after another 30 minutes. These intervals are pilot assumptions.
5. Replay samples, inject response loss and inspect live sandbox timelines. Roll out to a small brand cohort with a control group before expanding.

The web channel simulates outbound contact. Actual WhatsApp delivery receipts, production routing, collecting payment, refund policy, voice outreach and downstream delivery scans are outside this build. STOP is immediate and silent. Abuse ends politely. A human owns exceptions.

## Scorecard and rollout

| Measure | Definition and decision |
| --- | --- |
| Contact SLA | First message within 30 minutes of attempt / eligible NDRs. Monitor p50 and p95 lag, separating historical backfill. Target all eligible cases. |
| Four-week RTO | Matured returned COD orders / matured COD orders for the same pilot cohort. Confirm baseline with Ritu, then aim below 24% from 31%. |
| Re-attempt success | Delivered on next run / completed re-attempts. Target above 70%. Join courier scans by AWB. |
| Resolution | Median first contact to accepted action under 2 hours. Track unresolved age separately to expose selection bias. |
| Economics | Total channel, infra and labour spend / recoveries. Investigate above ₹10. Recompute with delivered outcomes and compare incremental avoided freight to control. |

Week one, randomize by customer within brand and reason, keeping repeat contacts in one arm. Compare against the existing call desk. Review a daily sample by language, confirmation errors, opt-outs, rejects, retry rates and takeover latency. Investigate any duplicate booking, unauthorized return or post-STOP message immediately, pause affected automation and reconcile with dispatch. Do not infer saved freight from a payment link or scheduling acknowledgement alone.

Open questions for rollout include route cutoff by depot, whether a corrected address requires another scheduling call, the opt-out scope across brands, consent and deletion periods, and serviceability across city boundaries. Keep the pilot to one action per shipment until those contracts are clear.
