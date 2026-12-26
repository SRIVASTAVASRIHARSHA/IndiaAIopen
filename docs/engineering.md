# Relay engineering guide

A multilingual recovery desk for failed COD deliveries. The operator and customer use separate browser views. Every accepted change goes to the hosted Dellivery sandbox.

[Project overview](../README.md) · [Discovery](discovery.md) · [Incident role-play](walkthrough.md) · [Deploy to Render](https://render.com/deploy?repo=https://github.com/SRIVASTAVASRIHARSHA/IndiaAIopen)

## Run locally

Use Node 24 or newer. No external model key is needed.

```sh
npm ci
cp .env.example .env
npm start
```

Open [the public demo](http://localhost:3090). It needs network access to provision a fresh sandbox. Separately, AUTO_SANDBOX creates the main workspace unless TMS_KEY is supplied. Allow several minutes for 40 pages to sync. Set OPS_PASSWORD before starting for administrator access. This also enables network binding. The customer URL is a bearer link. Share it only with its intended recipient.

## Architecture

```mermaid
flowchart LR
  T[TMS feed] -->|poll| S[Node service]
  S <--> A[Local intent model and dialogue policy]
  S <--> C[Customer chat]
  S <--> O[Ops desk]
  S -->|persist pending action| D[(SQLite or Postgres)]
  S -->|stable idempotency key| W[TMS write]
  W -->|acknowledgement| S
```

- **Language and safety.** Script and phrase detection select English, Hinglish, Hindi, Tamil or Telugu. A character-trigram nearest-neighbour classifier covers paraphrases. Explicit rules handle STOP, policy, slots, address fields and confirmation. A prediction alone never authorizes a shipment change. No hosted LLM, raw request logging or model telemetry. Free-form customer messages can contain sensitive data and are visible in the authorized timeline. Original customer names and phone numbers are discarded.
- **Durability.** One process serializes turns per conversation. Each pending intent is saved before the call. Retry keys derive from NDR, AWB, action and payload. An uncertain write is retried with the same key after restart or a two-minute delay. Terminal 4xx responses go to review. A rolling 30-call window per key includes retries and polling. 429 honors Retry-After. Network and server faults use bounded exponential backoff with jitter.
- **Ops.** The console refreshes every four seconds. Human takeover clears old drafts. STOP overrides human control, blocks outreach and posts opt-out. No-response cases get one reminder and then desk assignment. REMINDER_MS controls both intervals. Brand overrides in brands.json set greeting, default language and action allowlist. Customer language takes precedence.
- **Metrics.** Contacted counts opened chats. Resolved counts accepted recovery or RTO actions. Rescue rate divides accepted slot, address and prepaid outcomes by contacted chats. Median elapsed time runs from opening to acknowledged outcome. Estimated ₹ per rescue equals (outbound messages × MESSAGE_INR + FIXED_INR) / recovered shipments. Both cost inputs default to zero for local web chat. Enter measured costs before using this figure for finance.

## Evaluation API

Set ENABLE_EVAL=true for grading. The Render blueprint enables it. Disable after grading. Evaluation keys are scoped to their sandbox and the base URL is fixed. The ops console only lists its configured tenant.

```sh
BASE=http://localhost:3090
curl -s "$BASE/api/eval/conversations" -H 'Content-Type: application/json' \
  -d '{"awb":"YOUR_AWB","tms_api_key":"YOUR_SANDBOX_KEY"}'
curl -s "$BASE/api/eval/conversations/CONVERSATION_ID/messages" \
  -H 'Content-Type: application/json' -d '{"text":"kal shaam"}'
```

Start returns conversation_id and messages. Follow-ups return messages after processing, including synchronous TMS calls. Confirm with another message. STOP returns an empty array. Health is available at /health.

## Verify

```sh
npm test
curl -fL https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797841775583-dellivery_pack_v1.1.zip -o /tmp/relay-pack.zip
unzip -p /tmp/relay-pack.zip sample_conversations.jsonl > /tmp/relay-samples.jsonl
npm run eval -- /tmp/relay-samples.jsonl
```

The 300 supplied development cases matched 300 expected outcomes after tuning. The harness uses a fixed Monday IST clock, a stub accepting syntactically valid PINs, and simulated reminder time. It checks gold fields and rejected invalid PINs. This is an in-sample regression measure. The live sandbox was separately exercised for re-attempt, address, prepaid, RTO and STOP. Unit and HTTP tests cover lost responses, duplicate confirmations, restart replay, calendar rules, access and takeover.

## Deploy

Use the Render link above with the public main branch. The blueprint requests one free web service and one free Postgres database in Singapore. Check plan availability before applying. Render generates DATA_SECRET and OPS_PASSWORD. Use username **ops** and the latter value from the service environment for the console. Keep DATA_SECRET stable. Changing it makes saved records unreadable. Optional TMS_KEY selects an existing tenant. Verify /health and run the two hooks with a fresh test AWB.

Render free services sleep when idle and free databases expire. During sleep polling and reminders pause. Use always-on compute and durable backed-up storage for a real pilot. See [Render limits](https://render.com/docs/free). Keep a single replica. For Docker, build with `docker build -t relay .` and run with `docker run --env-file .env -p 3090:3090 -v relay-data:/data relay` after setting OPS_PASSWORD and DATA_SECRET in .env.

Local development defaults to loopback and SQLite. Without DATA_SECRET the local database is plaintext. Hosted Postgres requires encryption with AES-256-GCM. Keep the database, credentials, pilot files and private chat links out of source control. Use TLS for network access.

## Scope limits

This is a sandbox pilot. The chat simulates WhatsApp. Public demos use a voice preview. Payment collection is excluded. Address changes keep the shipment city. Serviceability checks do not establish that the PIN matches that city. The dialogue policy supports one recovery per AWB. Opt-out is enforced per shipment. Before production add identity-based suppression across shipments, agent accounts, access audits, retention controls, distributed locks, abuse limits on public hooks and delivery scan reconciliation. A successful TMS action does not prove final delivery.

## Operations workspace

The **Rescue desk** combines a searchable inbox, conversation and event timeline with a shipment details panel. Use **/** to search, **J** and **K** to move between cases, **T** to switch the timeline and **?** for shortcuts. On narrow screens, select a row to open its conversation, then use the information button for shipment details.

Open **/** to go directly to Analytics with 15 sandbox shipments. Select **New demo shipment** or **Rescue desk** to try customer chats and takeover. No registration is required. Refreshing reuses the sandbox until the 12-hour session expires or the service restarts. Use **/account** for optional operator registration and **/admin** for private administration. The public demo uses a separate cookie even when an administrator is signed in.

Sign up for instant access to a persistent operator sandbox. Previously pending accounts get a sandbox on login. Operators can take over, reply and resume automation in their own inbox. Sign in as **ops** with OPS_PASSWORD for the main workspace and **Manage operators**. Admins can suspend and restore operator access.

Usernames, salted scrypt password hashes and access levels persist in the same database as shipments. Keep DATABASE_URL and DATA_SECRET stable and back up the database. Sessions expire after 12 hours or on restart. Guest shipments live in memory for the demo session. Restart recovery applies to persisted workspaces. Without OPS_PASSWORD the local server binds to loopback and administrator login is unavailable.

On the public Analytics page, choose a language and select **Run live demo**. Relay creates a sandbox shipment. A scripted customer requests a morning slot and confirms the agent’s proposal. The agent and TMS responses are live. Open the timeline to inspect the write and return to Analytics to see the updated counts. Each run adds one shipment. A booking still needs a delivery scan.

For a manual role-play, choose **Analytics → New demo shipment**, select a failure reason and language, and create the shipment. Open **Customer chat** and use a separate shipment for each terminal outcome.

## No-reply voice path

The judge's Voice preview creates a sandbox NDR and fast-forwards through a reminder and handoff. Audio uses the browser's speech engine. Installed voices vary. No telephone request is made by the demo.

For a controlled phone pilot, provision a [Twilio Voice number](https://www.twilio.com/docs/voice/api/call-resource) and set the variables in .env.example through the deployment's secret manager. VOICE_FROM is the provider number. VOICE_TO must be a verified, consenting test recipient in international format. Bind VOICE_AWB to one fresh shipment in the primary workspace and enable VOICE_CONSENT only for that test. Calls may incur charges. Disable after testing.

After two reminder intervals without a response, the desk receives the case. Only the primary workspace can dispatch one English reminder for the configured shipment. A durable reservation precedes the API request. Ambiguous results require manual provider review. The timeline shows the provider request outcome. An accepted request does not establish that anyone answered. There is no recording, speech capture or automated phone-based rescheduling. The customer confirms changes in chat.

## Final outcomes and access

Admins may record a verified Delivered or RTO result once for a rescued shipment. Confirm the shipment number against the carrier record before saving. Analytics reports recorded outcomes and missing results separately. This is manual reconciliation. Automated carrier scan ingestion and randomized lift measurement remain future work.

Customer chat links expire after 24 hours or process restart. Reopen the shipment in the desk to get a fresh link. Links and evaluation IDs are separate bearer capabilities. Pre-upgrade links must be reissued. Chat submissions are limited to 30 per token per minute, with an opt-out exception. A single instance is required for these limits, locks and sessions.

## Deployment continuity

Check the actual database plan and expiration under Render Postgres before submission. A free database expires after 30 days. Back up the database and preserve DATA_SECRET before any move. Use a persistent plan through the judging window. Verify /health, a fresh judge session, the two evaluation endpoints and a confirmed TMS write after deployment. If a deploy fails, use Render's previous successful deployment and verify the database remains readable.

### Availability and uncertain writes

Render uses /health for process liveness. /ready probes the case store and returns 503 when storage is inaccessible. At startup, a failed Postgres connection leaves guest demos available while Relay retries initialization every minute. Persistent routes then return 503 until storage loads. No account or evaluation data is silently redirected to ephemeral storage. This safeguard cannot extend a database subscription or recover deleted records.

If a write loses its acknowledgment, Relay checks the shipment endpoint after exhausted retries and before delayed replay. A reattempt requires the same AWB, scheduled status, date and slot. If the carrier does not confirm the requested effect, Relay keeps the outcome uncertain and reuses the original key on retry. Expired retry slots go to human review. The simulator never contributes evidence for real evaluator writes.
