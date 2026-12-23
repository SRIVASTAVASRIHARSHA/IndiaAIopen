# Relay · Dellivery NDR Rescue

**[Open the live app](https://relay-ndr-rescue-mkfu.onrender.com/) · [Watch the five-minute walkthrough](https://raw.githubusercontent.com/SRIVASTAVASRIHARSHA/IndiaAIopen/main/docs/media/relay-demo.mp4) · [Read the discovery note](docs/discovery.md)**

Relay helps customers recover a failed cash-on-delivery order in a WhatsApp-style web chat. It asks what went wrong, confirms the requested change in the customer’s language and records the transport system’s response in the shipment timeline.

[![Watch Relay in action. The Analytics dashboard shows the live demo controls, rescue metrics and recent shipments.](docs/media/preview.jpg)](https://raw.githubusercontent.com/SRIVASTAVASRIHARSHA/IndiaAIopen/main/docs/media/relay-demo.mp4)

[Download MP4](https://github.com/SRIVASTAVASRIHARSHA/IndiaAIopen/raw/refs/heads/main/docs/media/relay-demo.mp4) · [English subtitles](docs/media/relay-demo.srt) · 5 minutes · 1080p

## Try a rescue in under a minute

1. Open [Analytics](https://relay-ndr-rescue-mkfu.onrender.com/). No account is required. Each visitor starts with 15 sandbox shipments. The first load may take longer if the server is waking up.
2. Choose English, Hindi, Hinglish, Tamil or Telugu and select **Run live demo**. A scripted customer requests a morning delivery and confirms the slot. Relay processes both messages against the live TMS sandbox.
3. Select **Open shipment timeline**. Compare the proposed slot, customer confirmation and TMS acknowledgement. Return to **Analytics** to see the updated counts and shipment history.

**Try your own conversation.** Choose **New demo shipment → Unreachable → Create and open shipment**, then open **Customer chat**. Send `kal shaam`, change the slot to `subah` and check the date before replying `haan`. Sundays are excluded. Use fictional customer details only.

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
cp .env.example .env
npm start
```

Open [localhost on port 3090](http://localhost:3090/). The public demo needs the hosted TMS sandbox. The [test suite](test/) uses controlled fixtures.

The submission passed **22 automated tests** and matched **300 of 300 supplied development conversations**. The replay uses examples seen during tuning, a fixed clock and a simulated PIN check. It measures regression coverage. Unseen conversation accuracy and real delivery outcomes remain unmeasured. [Reproduce the evaluation](docs/engineering.md#verify).

This pilot uses a web chat and a sandbox TMS. It does not send production WhatsApp messages, place voice calls or collect payments. See [scope and production considerations](docs/engineering.md#scope-limits).

## Submission guide

- **Test access** — Open the [live demo](https://relay-ndr-rescue-mkfu.onrender.com/) without credentials. Choose Analytics for the industry comparison and savings calculator. Use a shipment’s customer chat link to play the recipient. Operators can register at `/account`. The private `/admin` login uses deployment credentials.
- **Setup** — See [environment variables](.env.example) and [architecture](ARCHITECTURE.md). Start the server before opening the local URL. Opening HTML directly redirects to the hosted demo.
- **Feature status** — Web chat, multilingual recovery, reminders, human takeover, analytics, sandbox TMS writes and pincode checks are implemented. Real WhatsApp delivery, outbound voice and final delivery attribution are outside this build. Benchmark figures link to company publications in Analytics. The calculator uses assumed avoided returns.
- **AI usage log** — OpenAI Codex assisted with implementation, UI, documentation, research, test generation and debugging. Runtime decisions use local classification, rules and translated templates. The 300 supplied examples were used during development. Their replay score measures regression coverage and cannot establish accuracy on unseen conversations.
