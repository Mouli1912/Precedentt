# The most useful incident response tool remembers the decision behind the last outage

At 10:13, checkout latency crosses two seconds. Requests begin timing out. The database pool is full, and the deploy from forty minutes ago changed database configuration.

The on-call engineer has seen this shape before. Under pressure, though, the fastest familiar action can be the wrong one: restart the pods and hope the connections clear.

That is exactly the kind of moment where an incident response assistant should do more than summarize logs. It should connect today's incident to the incident that taught the team what not to do.

## A symptom is not yet a safe action

In the Precedent demo, the current alert is **INC-031**, a checkout p99 latency spike. Its triage points to database connection-pool exhaustion and surfaces two earlier examples, **INC-001** and **INC-014**.

The important context is not just that the same metric was high before. The earlier incidents explain the failure mechanism: restarting pods without addressing pool capacity created a reconnection storm and made database pressure worse. A linked team decision, **DEC-014**, turned that lesson into an operational guardrail: check pool capacity or PgBouncer before restarting checkout pods.

Now consider a new proposal: “Restart checkout pods immediately to clear p99 latency.”

Without that history, it sounds like a reasonable attempt to clear stuck workers. With the history, the proposal is a repeat of an action the team has already learned to avoid. Precedent surfaces the matching decision and incident citations before the responder approves it. The operator withholds approval and considers the safer, evidence-backed path: verify pool usage, restore the known configuration, and use a controlled rollout.

## Memory that can be inspected

The point is not to let an AI make the production change. It is to make organizational memory available at the decision point.

Precedent stores incident and decision narratives in one Hindsight bank, and uses tags to distinguish their roles. Decision records can include the context, rejected alternatives, rationale, outcome, service, and source incident. When someone checks a proposal, the system recalls decision-tagged and incident-tagged memories from that shared bank, then returns a verdict with citations. A reflection operation can summarize patterns in successful and failed decisions.

That structure matters. A postmortem that says “pool saturation happened” is useful; a linked decision that explains why an unguarded restart is unsafe is more actionable. Connecting the event to the reasoning and the outcome makes the lesson easier to find when the next proposal is being discussed.

## A warning is not an enforcement mechanism

Memory should inform a responder, not disguise uncertainty as authority. A citation lets an engineer inspect the precedent, account for differences in traffic or architecture, and decide whether the old lesson still applies. In the demo, the system flags the proposal as a repeat and the human declines it; it does not autonomously block or deploy production changes.

That distinction also sets a useful bar for reliability tooling: show where a recommendation came from, separate evidence from inference, and keep the operator in control.

## What the demo shows today

The browser demo uses deterministic fixture data so the incident, its linked decision, and the proposal warning can be shown consistently. The backend contains live Hindsight-backed decision retain, recall, and reflect operations. Incident intake, triage, and resolution retention are not wired into the backend yet, so the demo should be understood as a product prototype rather than a claim of complete production integration.

The story is simple: an incident happens, a decision captures the lesson, and the next proposal is checked against that lesson before it becomes the next outage.
