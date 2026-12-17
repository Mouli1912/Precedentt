# Video outline: Stop the repeat before it becomes an outage

**Target length:** 90 seconds  
**Format:** Screen recording with voiceover; show the UI and readable citations.  
**Core story:** An incident triggers a risky proposal, and a linked past decision changes the human review.

## Beats

| Time | Picture | Voiceover / on-screen copy |
| --- | --- | --- |
| 0:00-0:08 | Alert opens on checkout incident **INC-031**; p99 latency is above 2 seconds. | “Checkout is timing out. The database pool is saturated, and a recent config deploy may be involved.” |
| 0:08-0:20 | Run/show memory-on triage. Highlight the pool-exhaustion hypothesis and citations **INC-001** and **INC-014**. | “This pattern has happened before. Precedent brings the earlier incidents into the current investigation.” |
| 0:20-0:33 | Open linked decision **DEC-014**: “Ban blind pod restarts during checkout DB pool saturation.” Show its source incident and rationale. | “After the last incident, the team recorded why a blind restart made the connection storm worse.” |
| 0:33-0:50 | In Decisions → Ask, submit: “Restart checkout pods immediately to clear p99 latency > 2s.” Keep Memory ON. | “Before we approve a new proposal, check it against what the team has already learned.” |
| 0:50-1:05 | Reveal **REPEAT** and cited memories. Cursor does not execute a deployment; presenter rejects the proposal. | “The proposal is flagged as a repeat. The responder sees the evidence and withholds approval.” |
| 1:05-1:20 | Show safer action text: verify active/idle pool use, restore known pool settings, use PgBouncer and a canary. | “Now the team can choose a controlled action grounded in prior outcomes.” |
| 1:20-1:30 | End card: incident → linked decision → proposal review. | “Precedent: institutional memory at the moment of decision. Human-led, evidence-linked.” |

## Production notes

- Use the fixture-backed web app for a repeatable recording; its mock incident is **INC-031** and its linked decision is **DEC-014**.
- Keep citations on screen long enough to read. Do not frame the verdict as autonomous deployment control: it is a warning in the human approval flow.
- If mentioning the implementation, say the backend's decision operations use Hindsight retain, recall, and reflect in one configured bank. Incident ingestion/triage is not yet wired to live backend routes.
