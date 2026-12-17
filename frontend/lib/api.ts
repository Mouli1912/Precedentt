import {
  Incident,
  TriageResult,
  DeployItem,
  WeeklyBrief,
  ReplayPoint,
  AskReflectResponse,
  ResolvePayload,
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

let mockDecisionsStore: DecisionRecord[] = [...MOCK_DECISIONS];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
export const DEFAULT_DEMO_MODE =
  process.env.NEXT_PUBLIC_USE_MOCK !== 'false' || !process.env.NEXT_PUBLIC_API_URL;

let runtimeDemoMode: boolean = DEFAULT_DEMO_MODE;

export function getRuntimeDemoMode(): boolean {
  return runtimeDemoMode;
}

export function setRuntimeDemoMode(enabled: boolean): void {
  runtimeDemoMode = enabled;
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = `${API_BASE_URL}${path}`;
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: 'include' });
  } catch {
    throw new Error(
      `Backend is unreachable at ${API_BASE_URL}. Start the backend server or turn Demo Mode ON.`
    );
  }
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      if (body && typeof body.detail === 'string') {
        detail = `: ${body.detail}`;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(`Backend request failed (${res.status}) for ${path}${detail}`);
  }
  return res;
}

export interface AuthUser {
  id: number;
  email: string;
  role: 'admin' | 'SRE' | 'viewer';
}

export async function authRequest<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new Error(`Account service is unreachable at ${API_BASE_URL}.`);
  }
  if (!response.ok) {
    let message = `Account request failed (${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.detail === 'string') message = body.detail;
      else if (Array.isArray(body.detail)) {
        message = body.detail.map((item: { msg?: string }) => item.msg).join(', ');
      }
    } catch {
      // Keep the HTTP status message when the response is not JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    return await authRequest<AuthUser>('/auth/me');
  } catch (error) {
    if (error instanceof Error && error.message === 'Authentication required') return null;
    throw error;
  }
}

export function signUp(email: string, password: string): Promise<AuthUser> {
  return authRequest<AuthUser>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logIn(email: string, password: string): Promise<AuthUser> {
  return authRequest<AuthUser>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logOut(): Promise<void> {
  return authRequest<void>('/auth/logout', { method: 'POST' });
}

const delay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));

export async function listIncidents(): Promise<Incident[]> {
  if (runtimeDemoMode) {
    await delay(500);
    return [...MOCK_INCIDENTS];
  }
  const res = await apiFetch('/v1/incidents');
  return res.json();
}

export async function getIncident(id: string): Promise<Incident | null> {
  if (runtimeDemoMode) {
    await delay(400);
    const incident = MOCK_INCIDENTS.find((i) => i.id === id);
    return incident || MOCK_INCIDENTS[0];
  }
  const res = await apiFetch(`/v1/incidents/${id}`);
  return res.json();
}

export async function triage(
  id: string,
  memory: 'on' | 'off'
): Promise<TriageResult> {
  if (runtimeDemoMode) {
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
  const res = await apiFetch(`/v1/incidents/${id}/triage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memory: memory === 'on' }),
  });
  return res.json();
}

export async function sendFeedback(
  suggestionId: string,
  verdict: 'accept' | 'reject' | 'worked' | 'failed',
  details?: { reason?: string }
): Promise<{ success: boolean; message: string }> {
  if (runtimeDemoMode) {
    await delay(350);
    return {
      success: true,
      message: `Feedback recorded: ${verdict} for suggestion ${suggestionId}`,
    };
  }
  const res = await apiFetch(`/v1/suggestions/${suggestionId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verdict, ...details }),
  });
  return res.json();
}

export async function resolveIncident(
  id: string,
  payload: ResolvePayload
): Promise<{ success: boolean; incident: Incident }> {
  if (runtimeDemoMode) {
    await delay(600);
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
        reason: payload.decision_note || payload.root_cause,
        outcome: 'worked',
        outcome_summary:
          payload.failed_steps.length > 0
            ? `Resolved in ${payload.time_to_resolve_minutes || 18}m. Avoided: ${payload.failed_steps.join('; ')}`
            : `Resolved in ${payload.time_to_resolve_minutes || 18}m.`,
        source: 'incident_resolution',
        source_incident_id: inc.id,
        tags: ['decision', 'incident', inc.service],
        decided_at: new Date().toISOString(),
        decided_by: '@alex.chen',
      };
      mockDecisionsStore = [newDecision, ...mockDecisionsStore];
    }
    return { success: true, incident: updated };
  }
  const res = await apiFetch(`/v1/incidents/${id}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function correctMemory(
  precedentId: string,
  reason?: string
): Promise<{ success: boolean }> {
  if (runtimeDemoMode) {
    await delay(400);
    return { success: true };
  }
  const res = await apiFetch(`/v1/precedents/${precedentId}/correct`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  return res.json();
}

export async function listDeploys(): Promise<DeployItem[]> {
  if (runtimeDemoMode) {
    await delay(500);
    return [...MOCK_DEPLOYS];
  }
  const res = await apiFetch('/v1/deploys');
  return res.json();
}

export async function simulateDeploy(payload: {
  service: string;
  files: string[];
  config_keys: string[];
}): Promise<DeployItem> {
  if (runtimeDemoMode) {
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
  const res = await apiFetch('/v1/deploys/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function getWeeklyBrief(): Promise<WeeklyBrief> {
  if (runtimeDemoMode) {
    await delay(500);
    return MOCK_WEEKLY_BRIEF;
  }
  const res = await apiFetch('/v1/insights/brief');
  return res.json();
}

export async function getReplay(): Promise<ReplayPoint[]> {
  if (runtimeDemoMode) {
    await delay(600);
    return MOCK_REPLAY_POINTS;
  }
  const res = await apiFetch('/v1/replay');
  return res.json();
}

export async function askReflect(question: string): Promise<AskReflectResponse> {
  if (runtimeDemoMode) {
    await delay(900);
    const q = question.toLowerCase();
    if (q.includes('pool') || q.includes('db') || q.includes('database') || q.includes('postgres')) {
      return MOCK_REFLECT_ANSWERS.pool;
    }
    if (q.includes('avoid') || q.includes('restart') || q.includes('mistake') || q.includes('wrong')) {
      return MOCK_REFLECT_ANSWERS.avoid;
    }
    return {
      ...MOCK_REFLECT_ANSWERS.default,
      question,
    };
  }
  const res = await apiFetch('/v1/reflect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  return res.json();
}

export async function fireDemoAlert(): Promise<{ success: boolean; incident_id: string }> {
  if (runtimeDemoMode) {
    await delay(500);
    return { success: true, incident_id: 'INC-031' };
  }
  const res = await apiFetch('/v1/alerts/demo', { method: 'POST' });
  return res.json();
}

export async function listDecisions(): Promise<DecisionRecord[]> {
  if (runtimeDemoMode) {
    await delay(450);
    return [...mockDecisionsStore];
  }
  const res = await apiFetch('/decisions');
  return res.json();
}

export async function createDecision(
  payload: DecisionCreatePayload
): Promise<DecisionRecord> {
  if (runtimeDemoMode) {
    await delay(500);
    const record: DecisionRecord = {
      id: `DEC-${Math.floor(Math.random() * 800 + 100)}`,
      title: payload.title,
      service: payload.service,
      decision: payload.decision,
      reason: payload.reason,
      outcome: payload.outcome,
      outcome_summary: payload.outcome_summary || 'Recorded in team decision memory.',
      source: payload.source || 'manual',
      source_incident_id: payload.source_incident_id,
      tags: payload.tags && payload.tags.length > 0 ? payload.tags : ['decision', payload.service],
      decided_at: new Date().toISOString(),
      decided_by: payload.decided_by || '@alex.chen',
    };
    mockDecisionsStore = [record, ...mockDecisionsStore];
    return record;
  }
  const res = await apiFetch('/decisions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: payload.title,
      context: payload.decision,
      reason: payload.reason,
      outcome: payload.outcome === 'worked' || payload.outcome === 'failed' ? payload.outcome : 'unknown',
      note: payload.outcome_summary,
      service: payload.service,
    }),
  });
  return res.json();
}

export async function evaluateProposal(
  payload: ProposalCheckRequest
): Promise<ProposalEvaluation> {
  if (runtimeDemoMode) {
    await delay(650);
    return evaluateMockProposal(payload.proposal, payload.service, mockDecisionsStore);
  }
  const res = await apiFetch('/decisions/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: payload.proposal, service: payload.service }),
  });
  return res.json();
}

export async function askDecision(
  question: string,
  options: { memory: boolean; service?: string }
): Promise<DecisionAskResult> {
  if (runtimeDemoMode) {
    await delay(options.memory ? 650 : 450);
    return askMockDecision(question, options.memory, mockDecisionsStore);
  }
  const res = await apiFetch('/decisions/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      service: options.service,
      memory: options.memory,
    }),
  });
  const data = await res.json();
  return {
    ...data,
    memory_used: options.memory,
  };
}

export async function sendDecisionFeedback(
  payload: DecisionFeedbackPayload
): Promise<{ success: boolean }> {
  if (runtimeDemoMode) {
    await delay(300);
    return { success: true };
  }
  const res = await apiFetch('/decisions/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function recallDecisionsForIncident(
  description: string,
  service?: string
): Promise<DecisionRecord[]> {
  if (runtimeDemoMode) {
    await delay(250);
    const q = description.toLowerCase();
    const keywords = q
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);

    const scored = mockDecisionsStore
      .map((dec) => {
        const hay = `${dec.title} ${dec.decision} ${dec.reason} ${dec.tags.join(' ')}`.toLowerCase();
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

  const params = service ? `?service=${encodeURIComponent(service)}` : '';
  const res = await apiFetch(`/decisions${params}`);
  const list: DecisionRecord[] = await res.json();
  return list.slice(0, 3);
}
