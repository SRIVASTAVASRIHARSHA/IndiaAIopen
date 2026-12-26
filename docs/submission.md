# Judge handoff

Open [Relay](https://relay-ndr-rescue-mkfu.onrender.com/) in a private window. No password is required. A cold start can take a minute.

1. Open **Test safeguards → Lost response**. Compare both key prefixes. The mock carrier applies one action and recognizes the retry. Inspect the events, then download the JSON evidence. This is a controlled fault injection test, not evidence of external carrier availability.
2. Select Hindi in Analytics and run the demo. Open the timeline and check that confirmation precedes TMS acceptance.
3. Open a fresh customer chat and try “कल शाम” (on Saturday use “परसों शाम”). Change the slot before confirming. Verify the latest choice in the timeline. A scheduled retry still needs a final delivery scan.
4. Select Voice preview to simulate silence after a reminder. Open the timeline and reply in customer chat. Automation resumes unless an operator has taken control. The preview never dials a phone.

## Outcome measurement

A rescued shipment means the TMS accepted a reattempt, address update, or payment-mode change. It is not proof of final delivery. Admins can record a carrier result and the evidence ledger shows Delivered, RTO, and Awaiting scan separately. In a real pilot, join final carrier scans by AWB and compare randomized Relay and manual-call groups for delivery success, return rate, cost and time to resolve. No causal RTO lift is claimed from this sandbox.

## Release verification

From a clean checkout of the deployed main branch, run these commands with Node 24 or later.

```sh
npm ci
npm test
EXPECTED_SHA=$(git rev-parse HEAD) npm run smoke -- --guest
```

The last command compares the first 12 commit characters with Render, checks polling status, the public shell, restricted admin access and evaluator route responses, then opens and logs out of a disposable guest workspace. Omit --guest to avoid tenant creation. BASE_URL overrides the live origin. Local servers without Render metadata can omit EXPECTED_SHA. A passing probe does not establish successful shipment writes. Check the demo timeline separately.

If the revision differs, wait for the deploy to finish. If the probe returns 429 or 502, check Render events and retry from a private window before submission. Confirm database retention through January 31. Keep credentials out of the submission.

## Three-line project description

Relay helps customers recover failed COD deliveries in five language modes and escalates uncertain cases to operators.
A Node.js workflow checks serviceability, confirms changes and writes to the sandbox TMS with stable retry keys.
Next I would compare final delivery scans against a manual-call control group and measure incremental savings.

### When the sandbox cannot create a tenant

A fresh judge session falls back to an isolated in-memory simulation with five synthetic shipments. The dashboard labels this mode and the timeline records local actions. Only PIN 560001 is serviceable in this simulation. A smoke result of “Simulation” verifies UI availability only. Open a fresh private session when the provider recovers and require “Sandbox” before claiming external write-back. Operators without an assigned tenant get a temporary private practice inbox during provisioning failures. Their account persists in Postgres and provisioning retries on the next login. Existing operator workspaces and automated evaluation endpoints never switch to simulated writes.
