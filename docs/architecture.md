# Architecture

The system has a Next.js web app, a FastAPI backend, a single Hindsight gateway, and a shared Hindsight bank. The frontend runs with fixture data by default. In live mode, the currently mounted backend API supports decision-memory operations; incident intake, triage, and resolution routes are not implemented yet.

```mermaid
flowchart LR
    UI["Next.js UI<br/>fixture mode by default"] -->|optional HTTP| API["FastAPI"]
    API --> DEC["Decision API"]
    DEC --> GW["HindsightGateway"]
    GW --> BANK[("One Hindsight bank<br/>incident + decision memories")]
    BANK -->|recall| DEC
    BANK -->|reflect| DEC
    DEC --> LLM["Decision-verdict LLM"]
    DEC --> UI
    INC["Incident capture / triage<br/>planned"] -.-> GW
```

Decision memory lifecycle:

1. `POST /decisions` formats the decision context and retains it in the configured bank.
2. `POST /decisions/ask` recalls decision-tagged and incident-tagged memories from that same bank, then returns a cited `repeat`, `caution`, or `clear` assessment.
3. `GET /decisions/insights` asks Hindsight to reflect on decision-tagged records.

See the root [README](../README.md) for environment variables, tags, and setup instructions. See [memory-design.md](./memory-design.md) for the retain/recall/reflect details.
