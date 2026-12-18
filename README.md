# Precedent

Precedent is an incident-response and decision-memory demo. It puts a current incident beside relevant past incidents and team decisions, so responders can use what happened before rather than repeat a known failure.

## Architecture

```mermaid
flowchart LR
    UI["Next.js web app<br/>mock fixtures by default"] -->|HTTP when configured| API["FastAPI"]
    API --> DEC["Decision Memory API<br/>retain / ask / insights"]
    API --> ASSIST["Assistant API<br/>recall + grounded answer"]
    DEC --> GW["HindsightGateway"]
    ASSIST --> GW
    GW -->|one configured bank| BANK[("Hindsight memory bank<br/>incident + decision narratives")]
    DEC --> LLM["Decision-verdict LLM"]
    ASSIST --> GROQ["Groq<br/>primary + fallback model"]
    BANK -->|recall results| DEC
    BANK -->|reflection| DEC
    DEC --> UI

    INC["Incident capture / triage<br/>planned integration"] -. retain + recall .-> GW
```

The `HindsightGateway` is the backend's single client boundary for Hindsight. Decision Memory uses it for retain, recall, and reflect. Assistant questions recall incident-tagged memories through `POST /v1/reflect`; the response is generated only from retrieved records, with incident IDs rendered as links. Incident-specific questions include the active incident ID in the recall query. The incident view also recalls decisions for triage, and a successful incident resolution is retained as a decision by the frontend. The FastAPI app in this checkout does not implement the incident GET/triage/resolve routes themselves; those screens use fixtures by default.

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

The Team Chat page and each incident's **Ask about this incident** action use `POST /v1/reflect`. That endpoint recalls up to eight `incident`-tagged memories from the same bank, then calls Groq using `LLM_PRIMARY`. If that model call fails, it retries with `LLM_FALLBACK`. The answer is restricted to recalled records, and linked incident IDs are derived from those records rather than accepted from model output. With no relevant, linkable memory, it explicitly says it cannot provide a history-backed answer and does not ask the model to improvise.

### Reflect

`GET /decisions/insights` calls Hindsight reflect on the configured bank with `tags=["decision"]`. Its query asks for patterns behind successful and failed technical decisions and incident resolutions. The returned reflection is exposed as the insights response. The Assistant uses Hindsight recall plus Groq generation; it does not call Hindsight's reflect operation.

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

### Enter the isolated interactive demo

Open `http://localhost:3000/` and choose **Explore Demo** (or go directly to `http://localhost:3000/demo`). No account or credentials are required. The demo mode uses synthetic incident, deploy, and decision records in a browser-only data store; all demo API operations are intercepted before any configured backend request. Changes persist in this browser session so they can be explored across pages. Use **Reset** in the top bar to restore the initial dataset, or **Exit Demo** to clear the demo session and return to `/`.

### Employee Authentication & Dev Tunnel Setup

Precedent includes a FastAPI authentication backend (`backend/app/api/auth.py`, `employees.py`, `admin.py`) backed by SQLite (`AUTH_DATABASE_URL`, default `sqlite:///./precedent_auth.db`) with Argon2id password hashing, server-side `HttpOnly` sessions, RBAC (`Super Admin`, `Administrator`, `Manager`, `Employee`), and audit logging.

1. Seed the authorized employee directory (and optionally bootstrap a Super Admin via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`):

```powershell
cd backend
python -m app.seed.seed_employees
```

2. Start FastAPI on port `8000`:

```powershell
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

3. Start Next.js on port `3000`:

```powershell
cd frontend
npm run dev
```

All browser authentication requests go through the same-origin Next.js server-side proxy at `/api/[...path]` (`frontend/app/api/[...path]/route.ts`), which forwards to `BACKEND_API_URL` (default `http://127.0.0.1:8000`). This ensures `http://localhost:3000` and Dev Tunnel origins (such as `https://wchtx8l3-3000.inc1.devtunnels.ms/`) communicate with the local FastAPI backend without exposing backend secrets or requiring a separate backend tunnel.

### Run the API against Hindsight and Groq

This requires a reachable Hindsight service, its bank/API credentials as applicable, and a Groq API key. The backend loads variables from `.env` using `python-dotenv`. Create a local `.env` from the example and replace the placeholder values; do not commit real credentials.

In PowerShell, from the repository root:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env and set HINDSIGHT_API_KEY and GROQ_API_KEY.
# LLM_PRIMARY and LLM_FALLBACK select the Assistant's primary and fallback Groq models.
python -m pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

`DECISION_LLM_PROVIDER` separately configures the Decision Memory proposal verdict model. If using its default Anthropic provider, also set `ANTHROPIC_API_KEY`; that key is not needed for Assistant chat.

For the frontend to use that API instead of fixtures, start it with:

```powershell
$env:NEXT_PUBLIC_USE_MOCK = "false"
$env:NEXT_PUBLIC_API_URL = "http://localhost:8000"
cd frontend
npm run dev
```

[`docker-compose.yml`](docker-compose.yml) does not provision Hindsight or the backend. Live incident intake, incident triage, and incident resolution routes are not implemented in the current FastAPI app; the UI uses fixtures for those flows.

## Checks

From the repository root:

```powershell
make test
```

For frontend lint/build checks, run `npm run lint` or `npm run build` from [frontend/](frontend/).
