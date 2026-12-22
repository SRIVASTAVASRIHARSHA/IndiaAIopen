# Five-minute walkthrough

1. Open the rescue desk. Filter to Active and Unreachable. Open Customer chat in a second tab. Send “kal shaam” and inspect the dated proposal. Change to “subah” before confirming with “haan”. If tomorrow is Sunday choose another offered day.
2. Show the Timeline and the accepted event. Send “haan” again. Only one booking should exist. Point out that the percentage counts accepted recovery actions.
3. Pick Address issue. Send “House 9, River Lane, near Metro, 56003”. Correct just the PIN with a six-digit serviceable value for the shipment city. Check the confirmation before accepting.
4. Take over a different case. A customer reply should have no automatic response. Reply as the desk, resume and send STOP. Show silent opt-out.
5. Run npm test and the sample replay. Explain why an offline score cannot predict delivered orders.

## Wrong booking role-play

**Ritu** — A driver got the wrong date. What are you doing about it?

**Engineer** — I’m sorry. I’ll take ownership and get dispatch to hold that run. I’ll first check the customer’s exact confirmation, the IST date we displayed, the outgoing request and the courier timeline. I’ll give you an update in 15 minutes with the affected shipment count and next steps.

**Ritu** — Can you just retry?

**Engineer** — Retrying a wrong instruction could leave the wrong date on the route. I’ll have dispatch reconcile the existing booking and use their approved correction process. If consent allows, the desk will confirm the intended slot with the customer. This API has no cancellation endpoint. I won’t claim the run is fixed until dispatch verifies it.

**Ritu** — How do we prevent a repeat?

**Engineer** — We’ll pause the affected path, review similar cases since the last release and add a regression test using a redacted reproduction. If it’s a lost response we’ll verify key reuse. If it’s a language or date error we’ll fix parsing and the confirmation screen. We’ll restart with a small monitored batch and share the incident timeline and owner.
