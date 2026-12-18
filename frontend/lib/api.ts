import {
  Incident,
  TriageResult,
  DeployItem,
  WeeklyBrief,
  ReplayPoint,
  AskReflectResponse,
  AskReflectOptions,
  ResolvePayload,
  Precedent,
  DecisionRecord,
  DecisionCreatePayload,
  ProposalCheckRequest,
  ProposalEvaluation,
  DecisionAskResult,
  DecisionFeedbackPayload,
} from './types';
import {
  MOCK_INCIDENTS,
  MOCK_TRIAGE_MEMORY_ON,
  MOCK_TRIAGE_MEMORY_OFF,
  MOCK_DEPLOYS,
  MOCK_WEEKLY_BRIEF,
  MOCK_REPLAY_POINTS,
  MOCK_REFLECT_ANSWERS,
  MOCK_DECISIONS,
  evaluateMockProposal,
  askMockDecision,
} from './mock';
import {
  addDemoDecision,
  addDemoDeploy,
  createDemoIncident,
  getDemoDecisions,
  getDemoDeploys,
  getDemoIncident,
  getDemoIncidents,
  getDemoReplay,
  getDemoWeeklyBrief,
  isDemoMode,
  nextDemoRecordId,
  resolveDemoIncident,
} from './demo-mode';
import { getAuthHeaders } from './auth';

let mockDecisionsStore: DecisionRecord[] = [...MOCK_DECISIONS];
const MOCK_DECISIONS_STORAGE_KEY = 'precedent-decision-memory';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';
export const IS_MOCK_MODE =
  process.env.NEXT_PUBLIC_USE_MOCK !== 'false' || !process.env.NEXT_PUBLIC_API_URL;

const delay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));

interface DecisionMemoryEntry {
  id: string;
  title: string;
  decision?: string;
  context: string;
  options_rejected: string[];
  reason: string;
  outcome: 'worked' | 'failed' | 'mixed' | 'pending' | 'unknown';
  note: string;
  date: string;
  tags: string[];
  service?: string;
  source?: DecisionRecord['source'];
  source_incident_id?: string;
  decided_by?: string;
}

function mapDecisionEntry(entry: DecisionMemoryEntry): DecisionRecord {
  return {
    id: entry.id,
    title: entry.title,
    service: entry.service || 'platform',
    decision: entry.decision || entry.title,
    context: entry.context,
    options_rejected: entry.options_rejected || [],
    reason: entry.reason,
    outcome: entry.outcome === 'unknown' ? 'pending' : entry.outcome,
    outcome_summary: entry.note,
    source: entry.source || 'manual',
    source_incident_id: entry.source_incident_id,
    tags: entry.tags || [],
    decided_at: entry.date,
    decided_by: entry.decided_by || 'sre-team',
  };
}

function isDecisionRecord(value: unknown): value is DecisionRecord {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'id' in value &&
    typeof value.id === 'string' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'decision' in value &&
    typeof value.decision === 'string' &&
    'reason' in value &&
    typeof value.reason === 'string'
  );
}

function readMockDecisions(): DecisionRecord[] {
  if (typeof window === 'undefined') return mockDecisionsStore;
  const saved = window.localStorage.getItem(MOCK_DECISIONS_STORAGE_KEY);
  if (!saved) return mockDecisionsStore;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isDecisionRecord)) {
      throw new Error('Stored decision memory has an invalid shape.');
    }
    mockDecisionsStore = parsed;
    return mockDecisionsStore;
  } catch (error) {
    console.error('Failed to load saved decision memory', error);
    return mockDecisionsStore;
  }
}

function saveMockDecisions(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      MOCK_DECISIONS_STORAGE_KEY,
      JSON.stringify(mockDecisionsStore)
    );
  }
}

export async function listIncidents(): Promise<Incident[]> {
  if (isDemoMode()) {
    await delay(350);
    return getDemoIncidents();
  }
  if (IS_MOCK_MODE) {
    await delay(500);
    return [...MOCK_INCIDENTS];
  }
  const res = await fetch(`${API_BASE_URL}/v1/incidents`);
  if (!res.ok) throw new Error('Failed to fetch incidents');
  return res.json();
}

export async function getIncident(id: string): Promise<Incident | null> {
  if (isDemoMode()) {
    await delay(250);
    return getDemoIncident(id);
  }
  if (IS_MOCK_MODE) {
    await delay(400);
    const incident = MOCK_INCIDENTS.find((i) => i.id === id);
    return incident || MOCK_INCIDENTS[0];
  }
  const res = await fetch(`${API_BASE_URL}/v1/incidents/${id}`);
  if (!res.ok) return null;
  return res.json();
}

export async function triage(
  id: string,
  memory: 'on' | 'off'
): Promise<TriageResult> {
  if (isDemoMode()) {
    await delay(500);
    if (memory === 'off') {
      return {
        ...MOCK_TRIAGE_MEMORY_OFF,
        incident_id: id,
        generated_at: new Date().toISOString(),
      };
    }
    if (id === 'INC-031') {
      return {
        ...MOCK_TRIAGE_MEMORY_ON,
        incident_id: id,
        generated_at: new Date().toISOString(),
      };
    }
    const incident = getDemoIncident(id);
    if (!incident) throw new Error(`Demo incident ${id} was not found.`);
    const relatedIncidents = getDemoIncidents()
      .filter((record) =>
        record.id !== incident.id &&
        record.service === incident.service &&
        Boolean(record.root_cause)
      )
      .slice(0, 3);
    const relatedDecisions = getDemoDecisions()
      .filter((decision) => decision.service === incident.service)
      .slice(0, 3);
    const precedents: Precedent[] = relatedIncidents.map((record, index) => ({
      id: record.id,
      service: record.service,
      summary: record.title,
      root_cause: record.root_cause || 'No verified cause recorded.',
      fix: record.fix || 'No verified remediation recorded.',
      failed_fixes: [],
      successes: record.status === 'resolved' && record.fix ? 1 : 0,
      failures: 0,
      last_used_at: record.opened_at,
      relevance: Math.max(50, 90 - index * 10),
    }));
    const rootCause = incident.root_cause || `Investigate the ${incident.service} alert signature`;
    return {
      incident_id: id,
      memory_used: true,
      partial_context: relatedIncidents.length === 0,
      memory_unavailable: false,
      generated_at: new Date().toISOString(),
      hypotheses: [{
        id: `hyp-${incident.id.toLowerCase()}`,
        root_cause: rootCause,
        confidence: incident.root_cause ? 'high' : 'medium',
        evidence: precedents.map((precedent) => ({
          precedent_id: precedent.id,
          why: `${precedent.summary} is a related ${incident.service} incident.`,
        })),
        suggested_steps: incident.fix
          ? [`Verify the recorded root cause: ${rootCause}`, `Review the documented remediation: ${incident.fix}`]
          : [`Check the service metrics for ${incident.signature}`, 'Review recent deploys and service logs before applying a change'],
        avoid: incident.service === 'checkout' ? MOCK_TRIAGE_MEMORY_ON.hypotheses[0].avoid : [],
        score: incident.root_cause ? 0.88 : 0.64,
        score_basis: `${relatedIncidents.length} related sample incident(s) and ${relatedDecisions.length} service decision(s)`,
        grounded: relatedIncidents.length > 0,
      }],
      precedents,
      related_decisions: relatedDecisions,
    };
  }
  if (IS_MOCK_MODE) {
    await delay(800); // realistic triage reasoning time
    if (memory === 'off') {
      return {
        ...MOCK_TRIAGE_MEMORY_OFF,
        incident_id: id,
        generated_at: new Date().toISOString(),
      };
    }
    return {
      ...MOCK_TRIAGE_MEMORY_ON,
      incident_id: id,
      generated_at: new Date().toISOString(),
    };
  }
  const res = await fetch(`${API_BASE_URL}/v1/incidents/${id}/triage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memory: memory === 'on' }),
  });
  if (!res.ok) throw new Error('Failed to triage incident');
  return res.json();
}

export async function sendFeedback(
  suggestionId: string,
  verdict: 'accept' | 'reject' | 'worked' | 'failed',
  details?: { reason?: string }
): Promise<{ success: boolean; message: string }> {
  if (isDemoMode()) {
    await delay(150);
    return {
      success: true,
      message: `Demo feedback recorded locally: ${verdict} for suggestion ${suggestionId}`,
    };
  }
  if (IS_MOCK_MODE) {
    await delay(350);
    return {
      success: true,
      message: `Feedback recorded: ${verdict} for suggestion ${suggestionId}`,
    };
  }
  const res = await fetch(`${API_BASE_URL}/v1/suggestions/${suggestionId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verdict, ...details }),
  });
  if (!res.ok) throw new Error('Failed to send feedback');
  return res.json();
}

export async function resolveIncident(
  id: string,
  payload: ResolvePayload
): Promise<{
  success: boolean;
  incident: Incident;
  decision_memory_saved?: boolean;
  decision_memory_error?: string;
}> {
  if (isDemoMode()) {
    await delay(300);
    const updated = resolveDemoIncident(id, payload);
    if (!updated) throw new Error(`Demo incident ${id} was not found.`);
    const shouldSaveDecision = payload.record_as_decision !== false;
    if (shouldSaveDecision) {
      addDemoDecision({
        id: nextDemoRecordId('DEC'),
        title: `Resolution for ${updated.id}: ${updated.title}`,
        service: updated.service,
        decision: payload.fix,
        context: `Root cause: ${payload.root_cause}`,
        options_rejected: payload.failed_steps,
        reason: payload.decision_note || payload.root_cause,
        outcome: 'worked',
        outcome_summary: `Resolved in ${payload.time_to_resolve_minutes || 18}m.`,
        source: 'incident_resolution',
        source_incident_id: updated.id,
        tags: ['decision', 'incident', `service:${updated.service}`, `incident:${updated.id}`],
        decided_at: new Date().toISOString(),
        decided_by: '@alex.chen',
      });
    }
    return {
      success: true,
      incident: updated,
      decision_memory_saved: shouldSaveDecision,
    };
  }
  if (IS_MOCK_MODE) {
    await delay(600);
    readMockDecisions();
    const inc = MOCK_INCIDENTS.find((i) => i.id === id) || MOCK_INCIDENTS[0];
    const updated: Incident = {
      ...inc,
      status: 'resolved',
      resolved_at: new Date().toISOString(),
      root_cause: payload.root_cause,
      fix: payload.fix,
    };
    if (payload.record_as_decision !== false) {
      const newDecision: DecisionRecord = {
        id: `DEC-${Math.floor(Math.random() * 800 + 100)}`,
        title: `Resolution for ${inc.id}: ${inc.title}`,
        service: inc.service,
        decision: payload.fix,
        context: `Root cause: ${payload.root_cause}`,
        options_rejected: payload.failed_steps,
        reason: payload.decision_note || payload.root_cause,
        outcome: 'worked',
        outcome_summary:
          payload.failed_steps.length > 0
            ? `Resolved in ${payload.time_to_resolve_minutes || 18}m. Avoided: ${payload.failed_steps.join('; ')}`
            : `Resolved in ${payload.time_to_resolve_minutes || 18}m.`,
        source: 'incident_resolution',
        source_incident_id: inc.id,
        tags: ['decision', 'incident', `service:${inc.service}`, `incident:${inc.id}`],
        decided_at: new Date().toISOString(),
        decided_by: '@alex.chen',
      };
      mockDecisionsStore = [newDecision, ...mockDecisionsStore];
      saveMockDecisions();
    }
    return {
      success: true,
      incident: updated,
      decision_memory_saved: payload.record_as_decision !== false,
    };
  }
  const res = await fetch(`${API_BASE_URL}/v1/incidents/${id}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to resolve incident');
  const result: {
    success: boolean;
    incident: Incident;
    decision_memory_saved?: boolean;
  } = await res.json();
  if (payload.record_as_decision === false || result.decision_memory_saved) {
    return result;
  }

  try {
    await createDecision({
      title: `Resolution for ${id}: ${result.incident.title}`,
      service: result.incident.service,
      decision: payload.fix,
      context: `Incident ${id}; root cause: ${payload.root_cause}`,
      options_rejected: payload.failed_steps,
      reason: payload.decision_note || payload.root_cause,
      outcome: 'worked',
      outcome_summary: payload.failed_steps.length
        ? `Resolved in ${payload.time_to_resolve_minutes || 18}m. Avoided: ${payload.failed_steps.join('; ')}`
        : `Resolved in ${payload.time_to_resolve_minutes || 18}m.`,
      source: 'incident_resolution',
      source_incident_id: id,
      tags: ['decision', 'incident', `service:${result.incident.service}`],
    });
    return { ...result, decision_memory_saved: true };
  } catch (error) {
    return {
      ...result,
      decision_memory_saved: false,
      decision_memory_error:
        error instanceof Error ? error.message : 'Failed to retain decision memory.',
    };
  }
}

export async function correctMemory(
  precedentId: string,
  reason?: string
): Promise<{ success: boolean }> {
  if (isDemoMode()) {
    await delay(150);
    return { success: true };
  }
  if (IS_MOCK_MODE) {
    await delay(400);
    return { success: true };
  }
  const res = await fetch(`${API_BASE_URL}/v1/precedents/${precedentId}/correct`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw new Error('Failed to submit correction');
  return res.json();
}

export async function listDeploys(): Promise<DeployItem[]> {
  if (isDemoMode()) {
    await delay(300);
    return getDemoDeploys();
  }
  if (IS_MOCK_MODE) {
    await delay(500);
    return [...MOCK_DEPLOYS];
  }
  const res = await fetch(`${API_BASE_URL}/v1/deploys`);
  if (!res.ok) throw new Error('Failed to fetch deploys');
  return res.json();
}

export async function simulateDeploy(payload: {
  service: string;
  files: string[];
  config_keys: string[];
}): Promise<DeployItem> {
  if (isDemoMode()) {
    await delay(450);
    const hasDb =
      payload.config_keys.some((key) => /db|pool/i.test(key)) ||
      payload.files.some((file) => /db|database/i.test(file));
    const id = nextDemoRecordId('D');
    const service = payload.service || 'checkout';
    const deploy: DeployItem = {
      id,
      service,
      environment: 'demo',
      commit: 'demo-local',
      author: 'demo operator',
      timestamp: new Date().toISOString(),
      changed_files: payload.files.length ? payload.files : ['src/service/config.ts'],
      config_keys: payload.config_keys,
      status: hasDb ? 'warning' : 'healthy',
      warning: hasDb
        ? {
            deploy_id: id,
            service,
            message: 'This simulated change touches database pool settings; compare it with the checkout saturation precedent.',
            precedent_id: 'INC-001',
            watch_metrics: ['db.pool.in_use', 'checkout.p99_latency_ms', 'db.pool.wait_queue_length'],
          }
        : undefined,
    };
    addDemoDeploy(deploy);
    return deploy;
  }
  if (IS_MOCK_MODE) {
    await delay(700);
    const hasDb = payload.config_keys.some((k) => k.includes('db') || k.includes('pool')) ||
      payload.files.some((f) => f.includes('db') || f.includes('database'));
    
    return {
      id: `D-${Math.floor(Math.random() * 800 + 200)}`,
      service: payload.service || 'checkout',
      environment: 'production',
      commit: Math.random().toString(16).substring(2, 9),
      author: 'you (simulated)',
      timestamp: new Date().toISOString(),
      changed_files: payload.files.length ? payload.files : ['config/database.yaml'],
      config_keys: payload.config_keys.length ? payload.config_keys : ['db.pool.max_connections'],
      status: hasDb ? 'warning' : 'healthy',
      warning: hasDb
        ? {
            deploy_id: 'D-SIM',
            service: payload.service || 'checkout',
            message: 'This simulated change touches database pool settings. Resembles INC-001 (HikariCP pool starvation).',
            precedent_id: 'INC-001',
            watch_metrics: ['db.pool.in_use', 'checkout.p99_latency_ms', 'db.pool.wait_queue_length'],
          }
        : undefined,
    };
  }
  const res = await fetch(`${API_BASE_URL}/v1/deploys/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to simulate deploy');
  return res.json();
}

export async function getWeeklyBrief(): Promise<WeeklyBrief> {
  if (isDemoMode()) {
    await delay(300);
    return getDemoWeeklyBrief();
  }
  if (IS_MOCK_MODE) {
    await delay(500);
    return MOCK_WEEKLY_BRIEF;
  }
  const res = await fetch(`${API_BASE_URL}/v1/insights/brief`);
  if (!res.ok) throw new Error('Failed to fetch weekly brief');
  return res.json();
}

export async function getReplay(): Promise<ReplayPoint[]> {
  if (isDemoMode()) {
    await delay(350);
    return getDemoReplay();
  }
  if (IS_MOCK_MODE) {
    await delay(600);
    return MOCK_REPLAY_POINTS;
  }
  const res = await fetch(`${API_BASE_URL}/v1/replay`);
  if (!res.ok) throw new Error('Failed to fetch replay data');
  return res.json();
}

export async function askReflect(
  question: string,
  options: AskReflectOptions = {}
): Promise<AskReflectResponse> {
  if (isDemoMode()) {
    await delay(500);
    const questionText = question.toLowerCase();
    const incidents = getDemoIncidents();
    const currentIncident = options.incidentId
      ? getDemoIncident(options.incidentId)
      : null;
    if (
      questionText.includes('pool') ||
      questionText.includes('database') ||
      questionText.includes('postgres')
    ) {
      return {
        question,
        answer: MOCK_REFLECT_ANSWERS.pool.answer,
        citations: ['INC-001', 'INC-014', 'INC-031'],
        confidence: 'high',
        grounded: true,
      };
    }
    if (questionText.includes('avoid') || questionText.includes('restart')) {
      return {
        question,
        answer: MOCK_REFLECT_ANSWERS.avoid.answer,
        citations: ['INC-001', 'INC-014'],
        confidence: 'high',
        grounded: true,
      };
    }
    if (currentIncident) {
      return {
        question,
        answer: `The demo record for ${currentIncident.id} describes ${currentIncident.title}. ${
          currentIncident.root_cause
            ? `Recorded cause: ${currentIncident.root_cause}.`
            : 'No verified root cause is recorded yet.'
        } ${
          currentIncident.fix
            ? `Recorded remediation: ${currentIncident.fix}`
            : 'No verified remediation is recorded yet.'
        }`,
        citations: [currentIncident.id],
        confidence: currentIncident.root_cause ? 'high' : 'medium',
        grounded: true,
      };
    }
    const queryTerms = questionText.split(/[^a-z0-9]+/).filter((term) => term.length > 3);
    const match = incidents.find((incident) =>
      [incident.title, incident.service, incident.signature, incident.root_cause || '']
        .some((value) => queryTerms.some((term) => value.toLowerCase().includes(term)))
    );
    return match
      ? {
          question,
          answer: `${match.title} affected ${match.service}. ${
            match.root_cause || 'The sample incident has no verified root cause recorded.'
          }`,
          citations: [match.id],
          confidence: match.root_cause ? 'medium' : 'low',
          grounded: true,
        }
      : {
          question,
          answer: "I couldn't find a matching incident in the demo dataset, so I can't provide a history-backed answer.",
          citations: [],
          confidence: 'low',
          grounded: false,
        };
  }
  if (IS_MOCK_MODE) {
    await delay(900);
    const q = question.toLowerCase();
    const currentIncident = options.incidentId
      ? MOCK_INCIDENTS.find((incident) => incident.id === options.incidentId)
      : undefined;
    if (
      q.includes('pool') ||
      q.includes('db') ||
      q.includes('database') ||
      q.includes('postgres') ||
      (currentIncident?.service === 'checkout' &&
        options.incidentId === 'INC-031' &&
        (q.includes('incident') || q.includes('checkout') || q.includes('latency')))
    ) {
      return MOCK_REFLECT_ANSWERS.pool;
    }
    if (q.includes('avoid') || q.includes('restart') || q.includes('mistake') || q.includes('wrong')) {
      return MOCK_REFLECT_ANSWERS.avoid;
    }
    if (currentIncident) {
      const details = currentIncident.root_cause
        ? ` Recorded root cause: ${currentIncident.root_cause}.`
        : '';
      const fix = currentIncident.fix
        ? ` Recorded fix: ${currentIncident.fix}.`
        : " No verified root cause or fix is recorded.";
      return {
        question,
        answer: `The incident record describes ${currentIncident.title} for ${currentIncident.service}.${details}${fix}`,
        citations: [currentIncident.id],
        confidence: currentIncident.root_cause ? 'high' : 'medium',
        grounded: true,
      };
    }
    if (
      q.includes('redis') ||
      q.includes('redlock') ||
      q.includes('settlement')
    ) {
      return {
        question,
        answer:
          'The settlement incident record says the Redlock lease expired before the batch query completed. The recorded fix was to extend the lease to 15 seconds and process settlement keys in batches of 50.',
        citations: ['INC-019'],
        confidence: 'high',
        grounded: true,
      };
    }
    if (q.includes('stripe') || q.includes('webhook')) {
      return {
        question,
        answer:
          'The incident record shows webhook 500s with timestamp-tolerance errors, but it does not record a verified fix or outcome.',
        citations: ['INC-028'],
        confidence: 'medium',
        grounded: true,
      };
    }
    return {
      question,
      answer:
        "I couldn't find a relevant incident in team memory, so I can't give a history-backed answer or recommend a fix.",
      citations: [],
      confidence: 'low',
      grounded: false,
    };
  }
  const res = await fetch(`${API_BASE_URL}/v1/reflect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    credentials: 'include',
    body: JSON.stringify({ question, incident_id: options.incidentId }),
  });
  if (!res.ok) throw new Error('Failed to query reflect agent');
  return res.json();
}

export async function fireDemoAlert(): Promise<{ success: boolean; incident_id: string }> {
  if (isDemoMode()) {
    await delay(250);
    const incident = createDemoIncident();
    return { success: true, incident_id: incident.id };
  }
  if (IS_MOCK_MODE) {
    await delay(500);
    return { success: true, incident_id: 'INC-031' };
  }
  const res = await fetch(`${API_BASE_URL}/v1/alerts/demo`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to trigger demo alert');
  return res.json();
}

export async function listDecisions(): Promise<DecisionRecord[]> {
  if (isDemoMode()) {
    await delay(250);
    return getDemoDecisions();
  }
  if (IS_MOCK_MODE) {
    await delay(450);
    return [...readMockDecisions()];
  }
  const res = await fetch(`${API_BASE_URL}/decisions`, {
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to fetch decisions');
  const entries: DecisionMemoryEntry[] = await res.json();
  return entries.map(mapDecisionEntry);
}

export async function createDecision(
  payload: DecisionCreatePayload
): Promise<DecisionRecord> {
  if (isDemoMode()) {
    await delay(250);
    const record: DecisionRecord = {
      id: nextDemoRecordId('DEC'),
      title: payload.title,
      service: payload.service,
      decision: payload.decision,
      context: payload.context || '',
      options_rejected: payload.options_rejected || [],
      reason: payload.reason,
      outcome: payload.outcome,
      outcome_summary: payload.outcome_summary,
      source: payload.source || 'manual',
      source_incident_id: payload.source_incident_id,
      tags: payload.tags && payload.tags.length > 0 ? payload.tags : ['decision', payload.service],
      decided_at: payload.date ? `${payload.date}T12:00:00Z` : new Date().toISOString(),
      decided_by: payload.decided_by || '@demo.operator',
    };
    addDemoDecision(record);
    return record;
  }
  if (IS_MOCK_MODE) {
    await delay(500);
    readMockDecisions();
    const record: DecisionRecord = {
      id: `DEC-${Math.floor(Math.random() * 800 + 100)}`,
      title: payload.title,
      service: payload.service,
      decision: payload.decision,
      context: payload.context,
      options_rejected: payload.options_rejected || [],
      reason: payload.reason,
      outcome: payload.outcome,
      outcome_summary: payload.outcome_summary,
      source: payload.source || 'manual',
      source_incident_id: payload.source_incident_id,
      tags: payload.tags && payload.tags.length > 0 ? payload.tags : ['decision', payload.service],
      decided_at: payload.date
        ? `${payload.date}T12:00:00Z`
        : new Date().toISOString(),
      decided_by: payload.decided_by || '@alex.chen',
    };
    mockDecisionsStore = [record, ...mockDecisionsStore];
    saveMockDecisions();
    return record;
  }
  const res = await fetch(`${API_BASE_URL}/decisions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    credentials: 'include',
    body: JSON.stringify({
      title: payload.title,
      decision: payload.decision,
      context: payload.context || '',
      options_rejected: payload.options_rejected || [],
      reason: payload.reason,
      outcome: payload.outcome === 'pending' ? 'unknown' : payload.outcome,
      note: payload.outcome_summary,
      service: payload.service,
      date: payload.date,
      source: payload.source || 'manual',
      source_incident_id: payload.source_incident_id,
      tags: payload.tags || [],
      decided_by: payload.decided_by || '@alex.chen',
    }),
  });
  if (!res.ok) throw new Error('Failed to create decision');
  const entry: DecisionMemoryEntry = await res.json();
  return mapDecisionEntry(entry);
}

export async function evaluateProposal(
  payload: ProposalCheckRequest
): Promise<ProposalEvaluation> {
  if (isDemoMode()) {
    await delay(350);
    return evaluateMockProposal(payload.proposal, payload.service, getDemoDecisions());
  }
  if (IS_MOCK_MODE) {
    await delay(650);
    return evaluateMockProposal(payload.proposal, payload.service, readMockDecisions());
  }
  const res = await fetch(`${API_BASE_URL}/decisions/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    credentials: 'include',
    body: JSON.stringify({ question: payload.proposal, service: payload.service }),
  });
  if (!res.ok) throw new Error('Failed to evaluate proposal');
  return res.json();
}

export async function askDecision(
  question: string,
  options: { memory: boolean; service?: string }
): Promise<DecisionAskResult> {
  if (isDemoMode()) {
    await delay(options.memory ? 350 : 200);
    return askMockDecision(question, options.memory, getDemoDecisions());
  }
  if (IS_MOCK_MODE) {
    await delay(options.memory ? 650 : 450);
    return askMockDecision(question, options.memory, readMockDecisions());
  }
  const res = await fetch(`${API_BASE_URL}/decisions/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    credentials: 'include',
    body: JSON.stringify({
      question,
      service: options.service,
      memory: options.memory,
    }),
  });
  if (!res.ok) throw new Error('Failed to ask decision memory');
  const data = await res.json();
  return {
    ...data,
    memory_used: options.memory,
  };
}

export async function sendDecisionFeedback(
  payload: DecisionFeedbackPayload
): Promise<{ success: boolean }> {
  if (isDemoMode()) {
    await delay(120);
    return { success: true };
  }
  if (IS_MOCK_MODE) {
    await delay(300);
    return { success: true };
  }
  const res = await fetch(`${API_BASE_URL}/decisions/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to retain decision feedback');
  return res.json();
}

export async function recallDecisionsForIncident(
  description: string,
  service?: string
): Promise<DecisionRecord[]> {
  if (isDemoMode()) {
    await delay(150);
    const query = description.toLowerCase();
    const keywords = query.split(/[^a-z0-9]+/).filter((word) => word.length >= 3);
    return getDemoDecisions()
      .map((decision) => {
        const searchable = [
          decision.title,
          decision.decision,
          decision.context || '',
          decision.reason,
          ...(decision.options_rejected || []),
          ...decision.tags,
        ].join(' ').toLowerCase();
        const score =
          (service && decision.service === service ? 2 : 0) +
          keywords.filter((keyword) => searchable.includes(keyword)).length;
        return { decision, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3)
      .map((entry) => entry.decision);
  }
  if (IS_MOCK_MODE) {
    await delay(250);
    const q = description.toLowerCase();
    const keywords = q
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);

    const scored = readMockDecisions()
      .map((dec) => {
        const hay = [
          dec.title,
          dec.decision,
          dec.context || '',
          dec.reason,
          ...(dec.options_rejected || []),
          ...dec.tags,
        ].join(' ').toLowerCase();
        let score = service && dec.service === service ? 2 : 0;
        for (const kw of keywords) {
          if (hay.includes(kw)) score += 1;
        }
        return { dec, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.dec);

    return scored;
  }

  const params = new URLSearchParams({ query: description });
  if (service) params.set('service', service);
  const res = await fetch(`${API_BASE_URL}/decisions/recall?${params.toString()}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to recall decisions for incident');
  const entries: DecisionMemoryEntry[] = await res.json();
  return entries.map(mapDecisionEntry).slice(0, 3);
}
