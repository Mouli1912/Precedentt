# Memory Design

Precedent uses one configured Hindsight bank for incident and decision narratives. A memory's tags identify its kind and make category-specific recall possible without splitting related history across banks.

## Bank

`HINDSIGHT_BANK_ID` selects the shared bank (default `precedent-team-memory`). The configured Hindsight service is set with `HINDSIGHT_BASE_URL`; an API key can be supplied through `HINDSIGHT_API_KEY`. Backend Hindsight calls are encapsulated in the [Hindsight gateway](../backend/app/memory/gateway.py).

## Implemented tag sets

| Memory | Tags retained |
| --- | --- |
| Decision (`POST /decisions`) | `decision`, `outcome:<worked|failed|unknown>`, optionally `service:<service>` and `incident` when a source incident is supplied |
| Decision feedback (`POST /decisions/feedback`) | `decision`, `feedback`, `verdict:<useful|not_relevant>` |

Incident memories should be tagged `incident` and include service/diagnostic context to support targeted recall. Incident ingestion is not implemented in the current backend, so this is the shared-bank contract rather than a claim that a live incident-retain route exists.

## Retain, recall, reflect

- **Retain:** Decision endpoints turn structured fields into narrative text and retain it with tags and metadata in the shared bank.
- **Recall:** `POST /decisions/ask` issues separate semantic queries for `decision` and `incident` tags, using `tags_match="any"`. It supplies at most eight results per category to the verdict model. `memory=false` skips recall.
- **Reflect:** `GET /decisions/insights` reflects over memories tagged `decision` and asks for patterns behind worked and failed decisions/resolutions.

The category tags are query filters, not isolation boundaries: incident-derived decisions can carry both `decision` and `incident`, and an incident narrative can be searched with decision context in the same bank. The generic incident-retention/triage path is still pending.
