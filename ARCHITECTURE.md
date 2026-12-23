# Relay architecture

```mermaid
flowchart LR
  T[Sandbox TMS] -->|NDR pages| P[Poller]
  P --> W[Workflow]
  E[Evaluation API] --> W
  C[Customer web chat] <--> W
  O[Operations console] <-->|Refresh and takeover| W
  W <--> A[Intent rules, classifier and language templates]
  W <--> D[(SQLite locally or PostgreSQL on Render)]
  W -->|One consented test AWB after no reply| V[Optional Twilio Voice]
  W -->|Confirmed action with stable key| T
  T -->|Pincode coverage| W
```

## Data model

The cases table stores a primary id, a unique ref for lookup and a serialized payload. Shipment records hold shipment context, conversation state, language, a proposed action, pending write information and a chronological event list. Account and workspace records share the store. Configure DATA_SECRET for encryption and keep it stable across deploys. Session and concurrency controls are process-local.

## Failure handling and trade-offs

- The customer confirms a proposal before a shipment change. The workflow saves pending work and retries using the same key derived from NDR, AWB, action and payload. A lost response can then be reconciled by the TMS. Guest sessions are disposable.
- A single Node process keeps ordering simple. Before adding replicas, move locks and sessions to shared storage and coordinate rate limits across workers.
- Local classification and templates keep customer text out of external model prompts. Novel phrasing can still confuse the classifier. Escalate disputed payments and ask for clarification on conflicting time slots.
- Customer chat links grant access to one conversation. Treat links as sensitive. Links expire after 24 hours or a restart.
- A successful scheduling write is an intermediate outcome. Join final carrier scans to measure actual delivery and RTO reduction.

See [engineering notes](docs/engineering.md) and [discovery](docs/discovery.md).
