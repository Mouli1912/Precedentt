'use client';

import type {
  DecisionRecord,
  Incident,
  ReplayPoint,
  TimelineEvent,
  WeeklyBrief,
} from './types';
import {
  MOCK_DECISIONS,
  MOCK_DEPLOYS,
  MOCK_INCIDENTS,
} from './mock';
import type { DeployItem, ResolvePayload } from './types';

export const DEMO_SESSION_KEY = 'precedent-demo-session';
const DEMO_DATA_KEY = 'precedent-demo-data-v1';
export const DEMO_MODE_CHANGE_EVENT = 'precedent-demo-mode-change';

interface DemoState {
  incidents: Incident[];
  deploys: DeployItem[];
  decisions: DecisionRecord[];
}

const additionalIncidents: Incident[] = [
  {
    id: 'INC-030',
    service: 'checkout',
    title: 'Cart API elevated 5xx after cache rollout',
    severity: 'sev2',
    status: 'mitigated',
    signature: 'http.server.error_rate{route="/cart"} > 4%',
    opened_at: '2026-09-28T20:42:00Z',
    root_cause: 'A stale cache schema made cart serialization fail on older clients.',
    fix: 'Disabled the v2 cache writer and replayed the invalidation queue.',
    deploy_context: 'Deploy D-115 enabled cart cache v2 earlier that evening.',
  },
  {
    id: 'INC-027',
    service: 'fulfillment',
    title: 'Shipment event consumer lag reached 11 minutes',
    severity: 'sev2',
    status: 'resolved',
    signature: 'kafka.consumer.lag{group="shipment-events"} > 50000',
    opened_at: '2026-09-26T14:12:00Z',
    resolved_at: '2026-09-26T14:49:00Z',
    root_cause: 'A poison event repeatedly retried without a dead-letter threshold.',
    fix: 'Quarantined the malformed event and capped retries with a dead-letter queue.',
  },
  {
    id: 'INC-023',
    service: 'identity',
    title: 'Elevated login failures in EU region',
    severity: 'sev1',
    status: 'resolved',
    signature: 'auth.login.failure_rate{region="eu-west"} > 8%',
    opened_at: '2026-09-24T07:25:00Z',
    resolved_at: '2026-09-24T07:57:00Z',
    root_cause: 'The regional signing-key cache served an expired key after rotation.',
    fix: 'Purged the regional key cache and verified the rotation health check.',
    deploy_context: 'Key rotation completed 12 minutes before the first alert.',
  },
  {
    id: 'INC-021',
    service: 'payments',
    title: 'Settlement reconciliation job exceeded its window',
    severity: 'sev2',
    status: 'resolved',
    signature: 'batch.duration{job="settlement-reconcile"} > 900s',
    opened_at: '2026-09-22T23:10:00Z',
    resolved_at: '2026-09-23T00:02:00Z',
    root_cause: 'A missing index forced a sequential scan on the unsettled ledger table.',
    fix: 'Added a partial index and resumed reconciliation from the last checkpoint.',
  },
  {
    id: 'INC-017',
    service: 'search',
    title: 'Search indexing throughput fell below target',
    severity: 'sev3',
    status: 'resolved',
    signature: 'search.indexing.documents_per_second < 250',
    opened_at: '2026-09-20T11:36:00Z',
    resolved_at: '2026-09-20T12:04:00Z',
    root_cause: 'Bulk indexing used a batch size too small for the new shard count.',
    fix: 'Raised the bulk batch size to 800 documents and monitored heap pressure.',
  },
  {
    id: 'INC-011',
    service: 'fulfillment',
    title: 'Carrier label requests timing out intermittently',
    severity: 'sev3',
    status: 'mitigated',
    signature: 'carrier.client.timeout_rate > 2%',
    opened_at: '2026-09-16T16:08:00Z',
    root_cause: 'Carrier API latency exceeded the client timeout during regional peak.',
    fix: 'Enabled asynchronous label retries and served cached carrier metadata.',
  },
  {
    id: 'INC-006',
    service: 'identity',
    title: 'MFA verification latency above 1 second',
    severity: 'sev2',
    status: 'resolved',
    signature: 'auth.mfa.verify.p95 > 1000ms',
    opened_at: '2026-09-12T09:18:00Z',
    resolved_at: '2026-09-12T09:44:00Z',
    root_cause: 'A synchronous audit write blocked the MFA response path.',
    fix: 'Moved audit persistence to the buffered event pipeline.',
  },
];

const additionalDecisions: DecisionRecord[] = [
  {
    id: 'DEC-016',
    title: 'Quarantine poison shipment events after bounded retries',
    service: 'fulfillment',
    decision: 'Move malformed shipment events to the dead-letter queue after five attempts.',
    context: 'Consumer lag grew while one invalid payload retried indefinitely.',
    options_rejected: ['Increase consumer replicas without isolating the poison event'],
    reason: 'Scaling workers did not remove the repeatedly failing message.',
    outcome: 'worked',
    outcome_summary: 'Backlog drained in 9 minutes and the event remained available for replay.',
    source: 'postmortem',
    source_incident_id: 'INC-027',
    tags: ['decision', 'fulfillment', 'kafka', 'retry'],
    decided_at: '2026-09-26T15:10:00Z',
    decided_by: '@maya.patel',
  },
  {
    id: 'DEC-015',
    title: 'Keep key-rotation health checks regional',
    service: 'identity',
    decision: 'Verify cache refresh and signing-key age in every region before rotation completes.',
    context: 'EU login failures followed a successful global key rotation.',
    options_rejected: ['Treat a successful control-plane rotation as proof of regional readiness'],
    reason: 'Regional caches can lag even when the central rotation reports success.',
    outcome: 'worked',
    outcome_summary: 'Added a regional readiness gate to the rotation runbook.',
    source: 'incident_resolution',
    source_incident_id: 'INC-023',
    tags: ['decision', 'identity', 'key-rotation', 'cache'],
    decided_at: '2026-09-24T08:20:00Z',
    decided_by: '@alex.chen',
  },
  {
    id: 'DEC-018',
    title: 'Use async retries for carrier label generation',
    service: 'fulfillment',
    decision: 'Keep carrier calls off the synchronous shipment confirmation path.',
    context: 'Carrier latency caused intermittent label timeouts.',
    options_rejected: ['Raise the request timeout for all callers'],
    reason: 'Longer blocking requests would increase queue pressure during provider degradation.',
    outcome: 'mixed',
    outcome_summary: 'Confirmation latency improved; delayed labels still need a clear operator alert.',
    source: 'manual',
    source_incident_id: 'INC-011',
    tags: ['decision', 'fulfillment', 'carrier', 'timeouts'],
    decided_at: '2026-09-16T17:00:00Z',
    decided_by: '@jordan.lee',
  },
  {
    id: 'DEC-020',
    title: 'Avoid synchronous audit writes in authentication flows',
    service: 'identity',
    decision: 'Publish audit events to the buffered pipeline after MFA verification.',
    context: 'The audit database added tail latency to MFA requests.',
    options_rejected: ['Increase the MFA endpoint timeout'],
    reason: 'Timeout changes hide a blocking dependency rather than removing it.',
    outcome: 'worked',
    outcome_summary: 'MFA p95 returned below 300ms after the event-pipeline migration.',
    source: 'architecture',
    source_incident_id: 'INC-006',
    tags: ['decision', 'identity', 'audit', 'latency'],
    decided_at: '2026-09-12T10:15:00Z',
    decided_by: '@priya.nair',
  },
];

let cachedState: DemoState | undefined;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createInitialState(): DemoState {
  const seedAnchor = Date.parse('2026-09-29T10:14:00Z');
  const timeOffset = Date.now() - 15 * 60_000 - seedAnchor;
  const shift = (timestamp: string) =>
    new Date(Date.parse(timestamp) + timeOffset).toISOString();
  return {
    incidents: [...MOCK_INCIDENTS, ...additionalIncidents].map((incident) => ({
      ...incident,
      opened_at: shift(incident.opened_at),
      resolved_at: incident.resolved_at ? shift(incident.resolved_at) : undefined,
    })),
    deploys: MOCK_DEPLOYS.map((deploy) => ({
      ...deploy,
      timestamp: shift(deploy.timestamp),
    })),
    decisions: [...MOCK_DECISIONS, ...additionalDecisions].map((decision) => ({
      ...decision,
      decided_at: shift(decision.decided_at),
    })),
  };
}

function isDemoState(value: unknown): value is DemoState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<DemoState>;
  return (
    Array.isArray(state.incidents) &&
    Array.isArray(state.deploys) &&
    Array.isArray(state.decisions)
  );
}

export function isDemoMode(): boolean {
  return typeof window !== 'undefined' && window.sessionStorage.getItem(DEMO_SESSION_KEY) === 'active';
}

export function enterDemoMode(): void {
  if (!isDemoMode()) resetDemoData();
  window.sessionStorage.setItem(DEMO_SESSION_KEY, 'active');
  window.dispatchEvent(new Event(DEMO_MODE_CHANGE_EVENT));
}

export function clearDemoSession(): void {
  window.sessionStorage.removeItem(DEMO_SESSION_KEY);
  resetDemoData();
  window.dispatchEvent(new Event(DEMO_MODE_CHANGE_EVENT));
}

export function getDemoState(): DemoState {
  if (cachedState) return cachedState;
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(DEMO_DATA_KEY);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (!isDemoState(parsed)) {
        throw new Error('Saved demo data is invalid. Reset the demo to restore its sample data.');
      }
      cachedState = parsed;
      return cachedState;
    }
  }
  cachedState = createInitialState();
  return cachedState;
}

export function saveDemoState(state: DemoState): void {
  cachedState = state;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(state));
  }
}

export function resetDemoData(): void {
  cachedState = undefined;
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DEMO_DATA_KEY);
  }
}

export function getDemoIncidents(): Incident[] {
  return clone(getDemoState().incidents);
}

export function getDemoIncident(id: string): Incident | null {
  const incident = getDemoState().incidents.find((item) => item.id === id);
  return incident ? clone(incident) : null;
}

export function getDemoTimeline(id: string): TimelineEvent[] {
  const incident = getDemoIncident(id);
  if (!incident) return [];
  const opened = new Date(incident.opened_at);
  const timestamp = opened.toISOString().slice(11, 19);
  const events: TimelineEvent[] = [
    {
      id: `${incident.id}-alert`,
      at: timestamp,
      kind: 'alert',
      text: `Alert triggered for ${incident.service}: ${incident.title}`,
    },
    {
      id: `${incident.id}-triage`,
      at: new Date(opened.getTime() + 2 * 60_000).toISOString().slice(11, 19),
      kind: 'triage',
      text: `Precedent assistant reviewed the ${incident.service} incident signature.`,
    },
  ];
  if (incident.deploy_context) {
    events.splice(1, 0, {
      id: `${incident.id}-deploy`,
      at: new Date(opened.getTime() - 40 * 60_000).toISOString().slice(11, 19),
      kind: 'deploy',
      text: incident.deploy_context,
    });
  }
  if (incident.status === 'resolved' && incident.resolved_at) {
    events.push({
      id: `${incident.id}-resolution`,
      at: new Date(incident.resolved_at).toISOString().slice(11, 19),
      kind: 'resolution',
      text: incident.fix
        ? `Resolved with verified remediation: ${incident.fix}`
        : 'Incident marked resolved.',
    });
  }
  return events;
}

export function updateDemoIncident(
  id: string,
  update: (incident: Incident) => Incident
): Incident | null {
  const state = getDemoState();
  const index = state.incidents.findIndex((incident) => incident.id === id);
  if (index < 0) return null;
  const updated = update(state.incidents[index]);
  state.incidents[index] = updated;
  saveDemoState(state);
  return clone(updated);
}

export function createDemoIncident(): Incident {
  const state = getDemoState();
  const nextId = state.incidents.reduce((highest, incident) => {
    const number = Number(incident.id.replace(/\D/g, ''));
    return Number.isFinite(number) ? Math.max(highest, number) : highest;
  }, 0) + 1;
  const incident: Incident = {
    id: `INC-${String(nextId).padStart(3, '0')}`,
    service: 'checkout',
    title: 'Checkout payment authorization latency elevated',
    severity: 'sev2',
    status: 'open',
    signature: 'payments.authorization.p95 > 1200ms',
    opened_at: new Date().toISOString(),
    deploy_context: 'Demo alert generated locally; no external alerting service was contacted.',
    logs_redacted: 'DEMO [WARN] Authorization latency reached 1.4s; customer data is synthetic.',
  };
  state.incidents.unshift(incident);
  saveDemoState(state);
  return clone(incident);
}

export function resolveDemoIncident(id: string, payload: ResolvePayload): Incident | null {
  return updateDemoIncident(id, (incident) => ({
    ...incident,
    status: 'resolved',
    resolved_at: new Date().toISOString(),
    root_cause: payload.root_cause,
    fix: payload.fix,
  }));
}

export function getDemoDeploys(): DeployItem[] {
  return clone(getDemoState().deploys);
}

export function addDemoDeploy(deploy: DeployItem): void {
  const state = getDemoState();
  state.deploys.unshift(deploy);
  saveDemoState(state);
}

export function getDemoDecisions(): DecisionRecord[] {
  return clone(getDemoState().decisions);
}

export function addDemoDecision(decision: DecisionRecord): void {
  const state = getDemoState();
  state.decisions.unshift(decision);
  saveDemoState(state);
}

export function nextDemoRecordId(prefix: 'DEC' | 'D'): string {
  const state = getDemoState();
  const records = prefix === 'DEC' ? state.decisions : state.deploys;
  const nextId = records.reduce((highest, record) => {
    const number = Number(record.id.replace(/\D/g, ''));
    return Number.isFinite(number) ? Math.max(highest, number) : highest;
  }, 0) + 1;
  return `${prefix}-${String(nextId).padStart(3, '0')}`;
}

export function getDemoReplay(): ReplayPoint[] {
  const incidents = [...getDemoState().incidents].sort(
    (left, right) => left.opened_at.localeCompare(right.opened_at)
  );
  return incidents.map((incident, index) => {
    const history = incidents.slice(0, index + 1);
    const knownResolutions = history.filter((item) => item.root_cause && item.fix).length;
    const completed = history.filter((item) => item.status === 'resolved').length;
    return {
      incident_index: index + 1,
      memory_on_top1: Math.round((knownResolutions / (knownResolutions + 1)) * 100),
      memory_off_top1: Math.round((completed / history.length) * 50),
    };
  });
}

function causeCategory(incident: Incident): string {
  const text = `${incident.title} ${incident.root_cause || ''}`.toLowerCase();
  if (/pool|connection|postgres|database|sql/.test(text)) return 'Database connection capacity';
  if (/redis|lock|settlement/.test(text)) return 'Distributed lock and settlement contention';
  if (/webhook|stripe|payment authorization/.test(text)) return 'Payment processing and webhook reliability';
  if (/search|elastic|index|query/.test(text)) return 'Search indexing and query saturation';
  if (/cache|key rotation|signing-key/.test(text)) return 'Cache invalidation and key freshness';
  if (/kafka|consumer|event/.test(text)) return 'Event consumer backlog and retries';
  return 'Upstream dependency and request latency';
}

function recommendationFor(category: string): string {
  if (category.includes('Database')) return 'Validate pool capacity against peak concurrency and autoscaling limits.';
  if (category.includes('Distributed')) return 'Use bounded leases, idempotent batches, and explicit retry limits.';
  if (category.includes('Payment')) return 'Canary provider changes and verify webhook signatures against clock drift.';
  if (category.includes('Search')) return 'Watch queue depth and heap while adjusting shard and bulk-index settings.';
  if (category.includes('Cache')) return 'Gate rotations on regional cache freshness and retain a tested rollback path.';
  if (category.includes('Event')) return 'Bound retries and quarantine poison messages before scaling consumers.';
  return 'Use dependency timeouts, fallbacks, and service-level latency alerts.';
}

export function getDemoWeeklyBrief(): WeeklyBrief {
  const state = getDemoState();
  const incidents = state.incidents;
  const groups = new Map<string, Incident[]>();
  incidents.forEach((incident) => {
    const category = causeCategory(incident);
    groups.set(category, [...(groups.get(category) || []), incident]);
  });
  const recurring_causes = [...groups.entries()]
    .map(([cause, records]) => ({
      cause,
      count: records.length,
      services: [...new Set(records.map((record) => record.service))],
      precedent_ids: records.slice(0, 4).map((record) => record.id),
      recommendation: recommendationFor(cause),
    }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
  const serviceGroups = new Map<string, Incident[]>();
  incidents.forEach((incident) => {
    serviceGroups.set(incident.service, [...(serviceGroups.get(incident.service) || []), incident]);
  });
  const riskiest_services = [...serviceGroups.entries()]
    .map(([service, records]) => ({
      service,
      incidents_count: records.length,
      risk_level: (
        records.some((record) => record.severity === 'sev1' && record.status === 'open')
          ? 'high'
          : records.some((record) => record.status === 'open')
            ? 'medium'
            : 'low'
      ) as 'high' | 'medium' | 'low',
      top_vulnerability:
        records.find((record) => record.root_cause)?.root_cause || records[0].title,
    }))
    .sort((left, right) => right.incidents_count - left.incidents_count);
  const warnedDeploys = state.deploys.filter((deploy) => deploy.warning);
  const failedFixes = state.decisions.filter(
    (decision) => decision.outcome === 'failed' || decision.outcome === 'mixed'
  );
  const resolutionDurations = incidents
    .filter((incident) => incident.status === 'resolved' && incident.resolved_at)
    .map((incident) =>
      Math.max(
        0,
        Math.round(
          (new Date(incident.resolved_at || incident.opened_at).getTime() -
            new Date(incident.opened_at).getTime()) /
            60_000
        )
      )
    );
  const fallbackResolutionMinutes = resolutionDurations.length
    ? Math.round(
        resolutionDurations.reduce((total, duration) => total + duration, 0) /
          resolutionDurations.length
      )
    : 0;
  const resolutionMinutesForDecision = (decision: DecisionRecord): number => {
    const relatedIncident = incidents.find(
      (incident) => incident.id === decision.source_incident_id
    );
    if (!relatedIncident?.resolved_at) return fallbackResolutionMinutes;
    return Math.max(
      0,
      Math.round(
        (new Date(relatedIncident.resolved_at).getTime() -
          new Date(relatedIncident.opened_at).getTime()) /
          60_000
      )
    );
  };

  return {
    week_label: 'Recent demo reliability snapshot',
    generated_at: new Date().toISOString(),
    recurring_causes,
    riskiest_services,
    deploy_patterns: warnedDeploys.length
      ? [{
          pattern: `Risk warnings across ${new Set(warnedDeploys.map((deploy) => deploy.service)).size} services`,
          impact: `${warnedDeploys.length} sample deploys matched historical risk signals in the current demo dataset.`,
          mitigation: 'Use a canary, compare service-level indicators, and roll back on sustained regression.',
        }]
      : [],
    failed_fix_hall_of_shame: failedFixes.map((decision) => ({
      anti_pattern: decision.title,
      times_attempted: Math.max(1, decision.options_rejected?.length || 1),
      wasted_minutes_avg: resolutionMinutesForDecision(decision),
      lesson: decision.reason,
      citing_incidents: decision.source_incident_id ? [decision.source_incident_id] : [],
    })),
  };
}

