# Precedent

Precedent is an incident-response and decision-memory demo. It puts a current incident beside relevant past incidents and team decisions, so responders can use what happened before rather than repeat a known failure.

## Architecture

```mermaid
flowchart LR
    UI["Next.js web app<br/>mock fixtures by default"] -->|HTTP when configured| API["FastAPI"]
    API --> DEC["Decision API<br/>retain / ask / insights"]
    DEC --> GW["HindsightGateway"]
    GW -->|one configured bank| BANK[("Hindsight memory bank<br/>incident + decision narratives")]
    DEC --> LLM["Decision-verdict LLM"]
    BANK -->|recall results| DEC
    BANK -->|reflection| DEC
    DEC --> UI

    INC["Incident capture / triage<br/>planned integration"] -. retain + recall .-> GW
```

The `HindsightGateway` is the backend's single client boundary for Hindsight. Decision Memory uses it for retain, recall, and reflect. The incident view recalls decisions for triage, and a successful incident resolution is also retained as a decision by the frontend. The FastAPI app in this checkout does not implement the incident GET/triage/resolve routes themselves; those screens use fixtures by default.

## Exactly how Hindsight is used

Precedent configures one bank, `HINDSIGHT_BANK_ID` (default: `precedent-team-memory`), for both incident and decision memories. The categories are distinguished with tags, not separate banks. All Hindsight client calls go through the [Hindsight gateway](backend/app/memory/gateway.py).

### Retain

- `POST /decisions` formats a decision into a narrative containing its title, decision, context, rejected options, rationale, outcome, service, and optional source incident. It retains that narrative in the configured bank.
- Decision tags include `decision`, `outcome:<outcome>`, and `source:<source>`; `service:<service>` is added when a service is supplied. An incident-derived decision also gets `incident` and `incident:<id>`, so a single resolution memory can be recalled as both a decision and incident context.
- `POST /decisions/feedback` retains decision-recall feedback in the same bank with `decision`, `feedback`, and `verdict:<useful|not_relevant>` tags.
- `GET /decisions` recalls decision-tagged entries for the Memory view. `GET /decisions/recall?query=...&service=...` recalls decisions relevant to incident triage.
- Standalone incident narratives belong in this same bank with the `incident` tag. The current FastAPI app does not expose a standalone incident-retain endpoint.

### Recall

`POST /decisions/ask` takes a proposal/question and, when `memory` is enabled, makes two semantic recall requests against that same bank:

1. `tags=["decision"]`, `tags_match="any"` for earlier choices and outcomes.
2. `tags=["incident"]`, `tags_match="any"` for incident narratives.

Up to eight results from each category are passed with the proposal to the decision-verdict LLM. The response is `repeat`, `caution`, or `clear`, with an explanation and cited memory details. Setting `memory` to `false` skips both recalls. The frontend's default demonstration uses local fixtures; it does not call Hindsight.

### Reflect

`GET /decisions/insights` calls Hindsight reflect on the configured bank with `tags=["decision"]`. Its query asks for patterns behind successful and failed technical decisions and incident resolutions. The returned reflection is exposed as the insights response. An incident-only reflection endpoint is not currently connected.

## Setup

### Run the web demo (mock mode)

Requirements: Node.js 20.9 or newer (Next.js 16, as specified in [frontend/package.json](frontend/package.json)), and npm.

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The app uses its fixture data by default, so this path needs no API keys or Hindsight service. The included Docker Compose file also starts only this mock-mode web app:

```powershell
docker compose up --build
```

### Run the decision-memory API against Hindsight

This requires a reachable Hindsight service, its bank/API credentials as applicable, and an LLM key. The backend reads process environment variables; copying [.env.example](.env.example) alone does not load them into the process.

In PowerShell, from the repository root, set the relevant values for your environment:

```powershell
$env:HINDSIGHT_BASE_URL = "http://localhost:8888"
$env:HINDSIGHT_API_KEY = "<your-key>"
$env:HINDSIGHT_BANK_ID = "precedent-team-memory"
$env:ANTHROPIC_API_KEY = "<your-key>"
$env:DECISION_LLM_PROVIDER = "anthropic"
python -m pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

For the frontend to use that API instead of fixtures, start it with:

```powershell
$env:NEXT_PUBLIC_USE_MOCK = "false"
$env:NEXT_PUBLIC_API_URL = "http://localhost:8000"
cd frontend
npm run dev
```

[`docker-compose.yml`](docker-compose.yml) does not provision Hindsight or the backend. In this checkout, the FastAPI app currently mounts the decision router only; live incident intake, incident triage, and resolution retention still need implementation.

## Checks

From the repository root:

```powershell
make test
```

For frontend lint/build checks, run `npm run lint` or `npm run build` from [frontend/](frontend/).
