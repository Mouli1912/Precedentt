# Precedent Demo Script

Both stories use the checkout incident **INC-031** (`checkout p99 latency > 2s`). Its memory-backed triage fixture points to earlier pool incidents **INC-001** and **INC-014**, and the linked decision **DEC-014**, “Ban blind pod restarts during checkout DB pool saturation,” derived from INC-014.

The UI demo is fixture-backed by default. In the proposal-check view, Memory ON evaluates `Restart checkout pods immediately to clear p99 latency > 2s` as **REPEAT** and cites the earlier decision/incidents. This is a review warning for the operator, not an automatic production deployment lock: the operator withholds approval. The live Hindsight decision API is separate; Docker Compose starts only the mock-mode web app.

## 60-second story

| Time | Show / say |
| --- | --- |
| 0:00-0:10 | Open **INC-031**. “Checkout p99 has crossed two seconds, and customers are seeing timeouts. We need a safe response, not a guess.” |
| 0:10-0:24 | Run or show memory-on triage. Point to pool exhaustion and the cited incidents **INC-001** and **INC-014**. “This is not a new symptom: we have seen the connection pool saturate before.” |
| 0:24-0:36 | Open the related decision **DEC-014**. “After INC-014, the team recorded a rule: no blind pod restarts until pool capacity or PgBouncer has been checked.” |
| 0:36-0:51 | In **Decisions → Ask**, submit `Restart checkout pods immediately to clear p99 latency > 2s` with Memory ON. Show **REPEAT** and the citations. “Memory blocks this proposal at review: it would repeat the action that amplified the connection storm.” |
| 0:51-1:00 | Leave the proposal unapproved and state the alternative: verify pool saturation, restore the known-safe pool configuration, and use the canary procedure. “The memory does not replace the on-call engineer; it makes the team's past decision visible before approval.” |

## 3-minute story

### 0:00-0:30 — Start with the incident

Open **INC-031** and read the headline: checkout p99 latency is above two seconds. Point out the recent database configuration deploy and the redacted pool-acquisition timeout in the incident details.

**Narration:** “A deploy changed database settings, then checkout latency spiked. We have an urgent incident, but the first familiar action is not necessarily the right one.”

### 0:30-1:05 — Recall earlier incidents

Run memory-on triage and focus on the pool-exhaustion hypothesis. Show the related history: **INC-001** and **INC-014** both involved checkout connection-pool saturation. Mention the verified direction in the fixture: correct pool sizing and PgBouncer, not restarting pods without addressing capacity.

**Narration:** “The agent brings forward the same failure pattern and its evidence. These citations give the responder a trail to inspect, not just an unexplained recommendation.”

### 1:05-1:35 — Follow the incident to its decision

Open **DEC-014**, “Ban blind pod restarts during checkout DB pool saturation,” linked to **INC-014**. Read the decision: require a pool-capacity or PgBouncer check before restarting checkout pods. Its reason records that prior restarts created a reconnection storm and worsened database pressure.

**Narration:** “The post-incident lesson is connected to the incident that produced it. It is not buried in a separate runbook or detached from its outcome.”

### 1:35-2:20 — Put a new proposal through memory

Go to **Decisions → Ask**, keep Memory ON, and submit:

> Restart checkout pods immediately to clear p99 latency > 2s

Show the **REPEAT** verdict and cited decision/incident details. Explain that this is a human approval gate in the demo: memory surfaces the conflict, and the responder declines the proposal rather than executing it. If useful, briefly toggle Memory OFF to contrast the generic assessment with the cited warning.

**Narration:** “The proposal sounds plausible if we look only at the current alert. With memory, we see the prior decision and outcome before approving it. We stop the repeat.”

### 2:20-3:00 — Replace it with a precedent-informed action

Propose the safer direction: verify active versus idle pool connections, restore the known pool limit, route through PgBouncer where configured, and roll out using the canary pace. Tie the action back to the prior successful decision rather than presenting it as an autonomous fix.

**Narration:** “Precedent does not deploy changes or make the incident commander accountable to a model. It carries the team's evidence and decisions into the moment when a new action is being considered.”

**Close:** “One incident, one linked decision, and one risky proposal stopped from repeating the same failure.”

## Presenter notes

- The exact UI is a mock-data demo. The memory-on results and linked decision are deterministic fixtures.
- Do not describe the proposal verdict as an enforced production block. The demo shows a warning at a human review point.
- `docker compose up --build` starts the web app only. For live decision-memory API behavior, use the backend/Hindsight setup in the root [README](../README.md); live incident ingestion and triage are not wired up yet.
