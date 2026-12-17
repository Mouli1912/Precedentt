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

The `HindsightGateway` is the backend's single client boundary for Hindsight. The decision API uses it today. Incident capture, resolution, and triage are represented in the product/demo, but the corresponding backend routes are not implemented yet; the dotted path is the intended integration, not a live endpoint.

## Exactly how Hindsight is used

Precedent configures one bank, `HINDSIGHT_BANK_ID` (default: `precedent-team-memory`), for both incident and decision memories. The categories are distinguished with tags, not separate banks. All Hindsight client calls go through the [Hindsight gateway](backend/app/memory/gateway.py).

### Retain

- `POST /decisions` formats a decision into a narrative containing its title, context, rejected options, rationale, outcome, service, and optional source incident. It retains that narrative in the configured bank.
- Decision tags currently written by that endpoint are `decision` and `outcome:<outcome>`; it adds `service:<service>` when a service is supplied and `incident` when the decision references a source incident.
- `POST /decisions/feedback` retains decision-recall feedback in the same bank with `decision`, `feedback`, and `verdict:<useful|not_relevant>` tags.
- Incident narratives belong in this same bank and should carry the `incident` tag (plus service and diagnostic tags) so they can be recalled alongside decisions. Incident retention is not wired to a backend endpoint yet.

### Recall

`POST /decisions/ask` takes a proposal/question and, when `memory` is enabled, makes two semantic recall requests against that same bank:

1. `tags=["decision"]`, `tags_match="any"` for earlier choices and outcomes.
2. `tags=["incident"]`, `tags_match="any"` for incident narratives.

Up to eight results from each category are passed with the proposal to the decision-verdict LLM. The response is `repeat`, `caution`, or `clear`, with a short explanation and cited memory IDs. Setting `memory` to `false` skips both recalls. The frontend's default demonstration uses local fixtures; it does not call Hindsight.

### Reflect

`GET /decisions/insights` calls Hindsight reflect on the configured bank with `tags=["decision"]`. Its query asks for patterns behind successful and failed technical decisions and incident resolutions. The returned reflection is exposed as the insights response. An incident-only reflection endpoint is not currently connected.

## Setup

### Run the app with accounts and PostgreSQL

Copy [.env.example](.env.example) to `.env` and replace the example database password and any API keys you use. The `.env` file is ignored by git. Start PostgreSQL, the FastAPI API, and the web app together:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Open `http://localhost:3000` and create an account. New accounts are assigned the `viewer` role. Set `COOKIE_SECURE=true` when serving the API over HTTPS. Passwords are Argon2-hashed, and expiring session tokens are stored hashed in PostgreSQL and delivered only in an httpOnly cookie. Administrators can assign roles through `PATCH /auth/users/{user_id}/role`.

To bootstrap the first administrator, promote an existing account's `users.role` to `admin` in PostgreSQL; subsequent role changes can use the administrator-only endpoint.

### Run the web demo (mock mode)

Requirements: Node.js 20.9 or newer (Next.js 16, as specified in [frontend/package.json](frontend/package.json)), and npm.

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The app uses its fixture data by default, so this path needs no API keys or Hindsight service. Account creation and login still require the API and PostgreSQL services above.

### Run the decision-memory API against Hindsight

This requires a reachable Hindsight service, its bank/API credentials as applicable, and an LLM key. Copy [.env.example](.env.example) to `.env`; the backend loads it automatically for local development.

In PowerShell, from the repository root, start the database, install dependencies, and run the API:

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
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

[`docker-compose.yml`](docker-compose.yml) provisions PostgreSQL and the FastAPI backend, but does not provision Hindsight. Live incident intake, incident triage, and resolution retention still need implementation.

## Checks

From the repository root:

```powershell
make test
```

For frontend lint/build checks, run `npm run lint` or `npm run build` from [frontend/](frontend/).
