# Memory Design

Precedent uses one configured Hindsight bank for incident and decision narratives. A memory's tags identify its kind and make category-specific recall possible without splitting related history across banks.

## Bank

`HINDSIGHT_BANK_ID` selects the shared bank (default `precedent-team-memory`). The configured Hindsight service is set with `HINDSIGHT_BASE_URL`; an API key can be supplied through `HINDSIGHT_API_KEY`. Backend Hindsight calls are encapsulated in the [Hindsight gateway](../backend/app/memory/gateway.py).

## Implemented tag sets

| Memory | Tags retained |
| --- | --- |
| Decision (`POST /decisions`) | `decision`, `outcome:<worked|failed|mixed|pending|unknown>`, `source:<source>`, optionally `service:<service>`, and `incident` + `incident:<id>` when a source incident is supplied |
| Decision feedback (`POST /decisions/feedback`) | `decision`, `feedback`, `verdict:<useful|not_relevant>` |
| Incident-derived decision | Both `decision` and incident tags, allowing the same resolution memory to appear in either recall category |

Standalone incident memories should be tagged `incident` and include service/diagnostic context to support targeted recall. Incident ingestion is not implemented in the current FastAPI backend. A successfully resolved incident is retained as a decision by the frontend when the incident resolve API succeeds.

## Retain, recall, reflect

- **Retain:** `POST /decisions` retains the decision, context, rejected options, reason, outcome, service, and source incident in the shared bank. Decision metadata keeps the structured fields available to the Memory view.
- **Recall:** `GET /decisions` lists decision-tagged memories; `GET /decisions/recall` recalls related decisions by incident description and optional service. `POST /decisions/ask` issues separate semantic queries for `decision` and `incident` tags, using `tags_match="any"`, and supplies at most eight results per category to the verdict model. Its response includes cited details. `memory=false` skips recall.
- **Reflect:** `GET /decisions/insights` reflects over memories tagged `decision` and asks for patterns behind worked and failed decisions/resolutions.

The category tags are query filters, not isolation boundaries: incident-derived decisions carry both `decision` and `incident`, and both proposal checks and incident triage can retrieve relevant decision context from the same bank. The standalone incident-retention and triage API routes are still pending.
