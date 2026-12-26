# Relay · Dellivery NDR Rescue

**[Open the live app](https://relay-ndr-rescue-mkfu.onrender.com/) · [Watch the five-minute walkthrough](https://raw.githubusercontent.com/SRIVASTAVASRIHARSHA/IndiaAIopen/main/docs/media/relay-demo.mp4) · [Read the discovery note](docs/discovery.md)**

Relay helps customers recover a failed cash-on-delivery order in a WhatsApp-style web chat. It asks what went wrong, confirms the requested change in the customer’s language and records the transport system’s response in the shipment timeline.

[![Watch Relay in action. The Analytics dashboard shows the live demo controls, rescue metrics and recent shipments.](docs/media/preview.jpg)](https://raw.githubusercontent.com/SRIVASTAVASRIHARSHA/IndiaAIopen/main/docs/media/relay-demo.mp4)

[Download MP4](https://github.com/SRIVASTAVASRIHARSHA/IndiaAIopen/raw/refs/heads/main/docs/media/relay-demo.mp4) · [English subtitles](docs/media/relay-demo.srt) · 5 minutes · 1080p

[Deployment checks and submission guide](docs/submission.md)

## Evidence and limits

A post-development, hand-authored probe of 18 conversations across five language modes initially scored **12/18**. Six phrasing misses were reviewed, the rules were updated, and the same probe now scores **18/18** as a regression check. See [holdout.js](holdout.js). This is a small synthetic sample, so it does not estimate production accuracy. The supplied 300 conversations and 100 development probes remain separate.

The [evidence ledger](https://relay-ndr-rescue-mkfu.onrender.com/) labels each visitor workspace as Sandbox or Simulation. TMS outcomes are scheduling or update acknowledgments. Final delivery and RTO results are counted only when recorded. The managed free database expires January 21, 2027. The guest demo can continue without it, while saved accounts and evaluator persistence cannot be guaranteed through January 31 on the free plan.

## Try a rescue in under a minute

1. Open [Analytics](https://relay-ndr-rescue-mkfu.onrender.com/). No account is required. Check the workspace label. Sandbox sessions start with 15 shipments. If tenant creation fails, Simulation starts with five local examples and makes no external writes. The first load may take longer if the server is waking up.
2. Choose English, Hindi, Hinglish, Tamil or Telugu and select **Run live demo**. A scripted customer requests a morning delivery and confirms the slot. In Sandbox mode, Relay sends the confirmed action to the TMS. In Simulation, the timeline identifies local actions.
3. Select **Open shipment timeline**. Compare the proposed slot, customer confirmation and resulting system event. Return to **Analytics** to see the updated counts and shipment history.

**Test a lost response.** In Analytics, choose **Test safeguards**. Relay runs four synthetic conversations through its [workflow](workflow.js) and [retry client](tms.js) with an isolated mock carrier. Compare both request keys and the applied count, inspect the transcript, then export the JSON evidence. The other cases cover slot changes, invalid PINs and STOP. No customer data or operational metrics are involved.

**Try your own conversation.** Choose **New demo shipment → Unreachable → Create and open shipment**, then open **Customer chat**. Send `kal shaam` (on Saturday use `parso shaam`), change the slot to `subah` and check the date before replying `haan`. Sundays are excluded. Use fictional customer details only.

## Inside the recording

| Time | What to look for |
| --- | --- |
| 0:00 | Hindi customer chat beside the operator’s view |
| 0:40 | Telugu guided demo, manual replies and booking confirmation |
| 1:40 | Tamil conversation and transport acknowledgement |
| 2:20 | Recovery rates, shipment history, queue health and brand comparisons |
| 3:40 | Human takeover, a manual reply and STOP |
| 4:20 | Regression tests and rollout measures |

## How Relay handles a failed delivery

The Node service polls paginated non-delivery reports (NDRs). A local intent classifier and dialogue rules collect a delivery slot, corrected address and landmark, prepaid request or confirmed return. The agent checks PIN serviceability for address changes. Operators can take over a conversation and hand it back.

Relay records pending changes before submission and reuses the same idempotency key when a response is lost. The desk shows the difference between a requested change and an accepted booking. **A rescue counts an accepted recovery action.** A delivery scan is still needed to measure actual delivery success.

| Review area | Evidence |
| --- | --- |
| Client workflow, assumptions and success criteria | [Discovery note](docs/discovery.md) |
| Authentication, persistence, architecture and deployment | [Engineering guide](docs/engineering.md) |
| Exact automated grading hooks | [Evaluation API](docs/engineering.md#evaluation-api) |
| Language handling and consent | [Dialogue policy](agent.js) · [Language templates](copy.js) · [Brand rules](brands.json) |
| Retries, reminders and write-back | [TMS client](tms.js) · [Workflow](workflow.js) |
| Wrong reschedule and incident response | [Walkthrough](docs/walkthrough.md#wrong-booking-role-play) |

## Run and verify

Use Node.js 24 or newer. No hosted model key is required.

```sh
npm ci
npm test
test -f .env || cp .env.example .env
npm start
```

Open [localhost on port 3090](http://localhost:3090/). External write-back needs a working sandbox. The safeguards panel runs independently of the carrier. The [test suite](test/) uses controlled fixtures.

The submission passed **22 automated tests** and matched **300 of 300 supplied development conversations**. The replay uses examples seen during tuning, a fixed clock and a simulated PIN check. It measures regression coverage. Unseen conversation accuracy and real delivery outcomes remain unmeasured. [Reproduce the evaluation](docs/engineering.md#verify).

This pilot uses a web chat and a sandbox TMS. It does not send production WhatsApp messages, place public demo calls or collect payments. See [scope and production considerations](docs/engineering.md#scope-limits).

## Submission guide

- **Test access** — Open the [live demo](https://relay-ndr-rescue-mkfu.onrender.com/) without credentials. Choose Analytics for the industry comparison and savings calculator. Use a shipment’s customer chat link to play the recipient. Operators can register at `/account`. The private `/admin` login uses deployment credentials.
- **Setup** — See [environment variables](.env.example) and [architecture](ARCHITECTURE.md). Start the server before opening the local URL. Opening HTML directly redirects to the hosted demo.
- **Feature status** — Web chat, multilingual recovery, reminders, human takeover, analytics, sandbox TMS writes and pincode checks are implemented. Voice preview, an opt-in Twilio adapter and manual final delivery tracking are available. Real WhatsApp and automatic carrier scan ingestion are outside this build. Benchmark figures link to company publications in Analytics. The calculator uses assumed avoided returns.
- **AI usage log** — OpenAI Codex assisted with implementation, UI, documentation, research, test generation and debugging. Runtime decisions use local classification, rules and translated templates. The 300 supplied examples were used during development. Their replay score measures regression coverage and cannot establish accuracy on unseen conversations.

### Verify the latest pilot

- **Analytics → Voice preview** simulates no reply and opens a spoken reminder in the selected language. Browser audio depends on device support. No call is placed in the public demo. The optional [Twilio pilot](docs/engineering.md#no-reply-voice-path) has mock transport coverage only.
- **Analytics → Relay** separates recorded delivery results from TMS actions. Admins can enter a verified carrier result in shipment details.
- **npm test** includes 100 additional AI-authored probes across English, Hindi, Hinglish, Tamil and Telugu. These cover ten intent categories with two phrasings per language. First run scored 94/100. Six payment disputes missed escalation. After fixes, regression replay scored 100/100. These are synthetic development checks, not blind customer accuracy. Run `node challenge.js /path/to/sample_conversations.jsonl` to also check for exact initial-message overlap.
- **AI usage update** — Codex assisted with the voice adapter, safety controls, synthetic probes and tests. No provider credentials are required for tests.
