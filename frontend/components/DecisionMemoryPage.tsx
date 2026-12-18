'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  DecisionRecord,
  DecisionOutcome,
  DecisionAskResult,
  AskVerdict,
} from '@/lib/types';
import {
  listDecisions,
  createDecision,
  askDecision,
  sendDecisionFeedback,
} from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { MemoryToggle } from '@/components/incident/MemoryToggle';
import {
  Scale,
  ShieldAlert,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  BrainCircuit,
  ArrowUpRight,
  Clock,
  ThumbsUp,
  ThumbsDown,
  MessageSquarePlus,
  Library,
  RefreshCw,
  ZapOff,
} from 'lucide-react';
import clsx from 'clsx';

type DecisionsTab = 'ask' | 'log' | 'memory';

interface DecisionMemoryPageProps {
  initialTab?: DecisionsTab;
}

export const DecisionMemoryPage: React.FC<DecisionMemoryPageProps> = ({
  initialTab = 'ask',
}) => {
  const { success, memory: toastMemory, error, info } = useToast();

  // Active tab: Ask | Log | Memory
  const [activeTab, setActiveTab] = useState<DecisionsTab>(initialTab);

  // Learning events counter (feedback memories retained)
  const [learningEventsCount, setLearningEventsCount] = useState<number>(0);

  // Memory view state
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [loadingDecisions, setLoadingDecisions] = useState(true);
  const [decisionsError, setDecisionsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<string>('all');

  // Ask view state (with Memory ON/OFF side-by-side comparison)
  const [question, setQuestion] = useState('');
  const [memoryOn, setMemoryOn] = useState(true);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askResultOn, setAskResultOn] = useState<DecisionAskResult | null>(null);
  const [askResultOff, setAskResultOff] = useState<DecisionAskResult | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, 'useful' | 'not_relevant'>
  >({});
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState<string | null>(
    null
  );

  // Log view state
  const [logging, setLogging] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [logTitle, setLogTitle] = useState('');
  const [logService, setLogService] = useState('checkout');
  const [logContext, setLogContext] = useState('');
  const [logRejected, setLogRejected] = useState('');
  const [logReason, setLogReason] = useState('');
  const [logOutcome, setLogOutcome] = useState<DecisionOutcome>('worked');
  const [logNote, setLogNote] = useState('');
  const [logDate, setLogDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const loadDecisions = useCallback(async () => {
    try {
      const data = await listDecisions();
      setDecisions(data);
      setDecisionsError(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load decision memory.';
      setDecisionsError(msg);
    } finally {
      setLoadingDecisions(false);
    };
  }, []);

  useEffect(() => {
    let active = true;
    listDecisions()
      .then((data) => {
        if (!active) return;
        setDecisions(data);
        setDecisionsError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          err instanceof Error ? err.message : 'Failed to load decision memory.';
        setDecisionsError(msg);
      })
      .finally(() => {
        if (active) setLoadingDecisions(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredDecisions = useMemo(() => {
    return decisions.filter((d) => {
      const matchesOutcome =
        outcomeFilter === 'all' || d.outcome === outcomeFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.reason.toLowerCase().includes(q) ||
        d.decision.toLowerCase().includes(q) ||
        (d.context || '').toLowerCase().includes(q) ||
        (d.options_rejected || []).some((option) => option.toLowerCase().includes(q)) ||
        d.service.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q);
      return matchesOutcome && matchesSearch;
    });
  }, [decisions, searchQuery, outcomeFilter]);

  const runAsk = async (queryText: string, includeBothForCompare: boolean) => {
    if (!queryText.trim()) return;
    try {
      setAsking(true);
      setAskError(null);
      setFeedbackMap({});

      if (includeBothForCompare) {
        const [onRes, offRes] = await Promise.all([
          askDecision(queryText.trim(), { memory: true }),
          askDecision(queryText.trim(), { memory: false }),
        ]);
        setAskResultOn(onRes);
        setAskResultOff(offRes);
        toastMemory(
          'Memory Checked',
          `Recalled ${onRes.cited.length} citation(s) alongside Memory OFF baseline.`
        );
      } else if (memoryOn) {
        const onRes = await askDecision(queryText.trim(), { memory: true });
        setAskResultOn(onRes);
      } else {
        const offRes = await askDecision(queryText.trim(), { memory: false });
        setAskResultOff(offRes);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Backend error while querying decision memory.';
      setAskError(msg);
      error('Ask Failed', msg);
    } finally {
      setAsking(false);
    }
  };

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAsk(question, true);
  };

  const handleToggleMemory = async (nextEnabled: boolean) => {
    setMemoryOn(nextEnabled);
    if (!question.trim()) return;
    if (nextEnabled && !askResultOn) {
      await runAsk(question, false);
    } else if (!nextEnabled && !askResultOff) {
      await runAsk(question, false);
    } else {
      info(
        nextEnabled ? 'Memory ON highlighted' : 'Memory OFF highlighted',
        'Comparing both answers side by side.'
      );
    }
  };

  const handleCitationFeedback = async (
    citationId: string,
    verdict: 'useful' | 'not_relevant'
  ) => {
    try {
      setSubmittingFeedbackId(citationId);
      await sendDecisionFeedback({
        decision_id: citationId,
        query: question,
        verdict,
      });
      setFeedbackMap((prev) => ({ ...prev, [citationId]: verdict }));
      setLearningEventsCount((c) => c + 1);
      toastMemory(
        'Learning Event Retained',
        verdict === 'useful'
          ? `Marked ${citationId} as useful recall.`
          : `Marked ${citationId} as not relevant for future ranking.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to retain feedback.';
      error('Feedback Error', msg);
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTitle.trim() || !logReason.trim()) return;

    try {
      setLogging(true);
      setLogError(null);
      const created = await createDecision({
        title: logTitle.trim(),
        service: logService,
        decision: logTitle.trim(),
        context: logContext.trim(),
        options_rejected: logRejected
          .split(/[,\n]/)
          .map((option) => option.trim())
          .filter(Boolean),
        reason: logReason.trim(),
        outcome: logOutcome,
        outcome_summary: logNote.trim(),
        date: logDate,
        source: 'manual',
        tags: ['decision', `outcome:${logOutcome}`, logService],
      });
      setDecisions((prev) => [
        { ...created, decided_at: logDate ? `${logDate}T12:00:00Z` : created.decided_at },
        ...prev,
      ]);
      setLogTitle('');
      setLogContext('');
      setLogRejected('');
      setLogReason('');
      setLogNote('');
      success('Decision Logged', `${created.id} retained in team memory.`);
      setActiveTab('memory');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save decision.';
      setLogError(msg);
      error('Log Failed', msg);
    } finally {
      setLogging(false);
    }
  };

  const getOutcomePill = (outcome: DecisionOutcome) => {
    switch (outcome) {
      case 'worked':
        return (
          <Badge variant="success" size="sm" icon={<CheckCircle2 className="w-3 h-3" />}>
            worked
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="danger" size="sm" icon={<XCircle className="w-3 h-3" />}>
            failed
          </Badge>
        );
      case 'mixed':
        return (
          <Badge variant="warning" size="sm" icon={<AlertTriangle className="w-3 h-3" />}>
            mixed
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral" size="sm">
            pending
          </Badge>
        );
    }
  };

  const getStampConfig = (verdict: AskVerdict) => {
    switch (verdict) {
      case 'repeat':
        return {
          label: 'REPEAT',
          sublabel: 'Tried before & failed',
          stampClass:
            'border-red-600 text-red-700 bg-red-50 rotate-[-2deg]',
          cardClass: 'border-red-300 bg-red-50/40',
          icon: <ShieldAlert className="w-4 h-4 text-red-700" />,
        };
      case 'caution':
        return {
          label: 'CAUTION',
          sublabel: 'Proceed with care',
          stampClass:
            'border-amber-600 text-amber-800 bg-amber-50 rotate-[-2deg]',
          cardClass: 'border-amber-300 bg-amber-50/40',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700" />,
        };
      case 'clear':
        return {
          label: 'CLEAR',
          sublabel: 'New ground',
          stampClass:
            'border-emerald-600 text-emerald-700 bg-emerald-50 rotate-[-2deg]',
          cardClass: 'border-emerald-300 bg-emerald-50/40',
          icon: <Sparkles className="w-4 h-4 text-emerald-700" />,
        };
    }
  };

  const sampleProposals = [
    'Restart checkout pods immediately to clear p99 latency > 2s',
    'Disable Redis Redlock validation during end-of-day settlement batch',
    'Route checkout autoscaling through PgBouncer with pool max 50',
    'Use Edge KV cache for product search autocomplete',
    "Let's move our reporting data to MongoDB",
  ];

  const renderAskColumn = (
    modeLabel: string,
    isMemoryColumn: boolean,
    result: DecisionAskResult | null,
    isHighlighted: boolean
  ) => {
    if (!result) return null;
    const stamp = getStampConfig(result.verdict);

    return (
      <Card
        padding="md"
        className={clsx(
          'transition-all duration-150',
          isMemoryColumn ? stamp.cardClass : 'border-border bg-surface-muted/60',
          isHighlighted && 'ring-2 ring-primary/40 shadow-md'
        )}
        header={
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isMemoryColumn ? (
                <BrainCircuit className="w-4 h-4 text-memory" />
              ) : (
                <ZapOff className="w-4 h-4 text-text-muted" />
              )}
              <span className="text-sm font-semibold text-text">
                {modeLabel}
              </span>
            </div>
            <Badge variant={isMemoryColumn ? 'memory' : 'neutral'} size="sm">
              {isMemoryColumn
                ? `${result.cited.length} cited`
                : 'No historical memory'}
            </Badge>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Stamp Verdict + Headline */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-[200px]">
              <h3 className="text-base font-semibold text-text leading-snug">
                {result.headline}
              </h3>
              <p className="text-xs text-text-muted leading-relaxed">
                {result.why}
              </p>
            </div>

            <div
              className={clsx(
                'px-3 py-1.5 border-2 rounded-btn font-mono font-bold tracking-widest text-xs uppercase select-none shrink-0',
                stamp.stampClass
              )}
            >
              <div>{stamp.label}</div>
              <div className="text-[9px] font-sans font-medium tracking-normal opacity-80">
                {stamp.sublabel}
              </div>
            </div>
          </div>

          {/* Cited Decisions & Related Past Incidents */}
          {isMemoryColumn && (() => {
            const citedDecisions = (result.cited_details || []).filter(
              (m) => m.kind === 'decision'
            );
            const relatedIncidents = (result.cited_details || []).filter(
              (m) => m.kind === 'incident'
            );

            return (
              <div className="space-y-4 pt-3 border-t border-border/70">
                {/* Cited Decisions */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-text block">
                    Cited Decisions ({citedDecisions.length})
                  </span>
                  {citedDecisions.length > 0 ? (
                    <div className="space-y-2">
                      {citedDecisions.map((mem) => {
                        const fb = feedbackMap[mem.id];
                        const busy = submittingFeedbackId === mem.id;
                        return (
                          <div
                            key={mem.id}
                            className="p-3 rounded-btn bg-white border border-border space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-semibold px-2 py-0.5 rounded bg-surface-muted text-primary border border-border">
                                  {mem.id}
                                </span>
                                <span className="font-semibold text-text">
                                  {mem.title}
                                </span>
                              </div>
                              {mem.outcome && (
                                <Badge variant="neutral" size="sm">
                                  {mem.outcome}
                                </Badge>
                              )}
                            </div>

                            <p className="text-text-muted leading-relaxed">
                              {mem.reason}
                            </p>

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant={fb === 'useful' ? 'primary' : 'secondary'}
                                disabled={busy || fb !== undefined}
                                leftIcon={<ThumbsUp className="w-3 h-3" />}
                                onClick={() =>
                                  handleCitationFeedback(mem.id, 'useful')
                                }
                              >
                                {fb === 'useful' ? 'Useful recall ✓' : 'Useful recall'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={
                                  fb === 'not_relevant' ? 'danger' : 'ghost'
                                }
                                disabled={busy || fb !== undefined}
                                leftIcon={<ThumbsDown className="w-3 h-3" />}
                                onClick={() =>
                                  handleCitationFeedback(mem.id, 'not_relevant')
                                }
                              >
                                {fb === 'not_relevant'
                                  ? 'Not relevant ✓'
                                  : 'Not relevant'}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted italic">
                      No past decisions matched this proposal.
                    </p>
                  )}
                </div>

                {/* Related past incidents */}
                <div className="space-y-2 pt-2 border-t border-border/60">
                  <span className="text-xs font-semibold text-text block">
                    Related past incidents ({relatedIncidents.length})
                  </span>
                  {relatedIncidents.length > 0 ? (
                    <div className="space-y-2">
                      {relatedIncidents.map((inc) => {
                        const fb = feedbackMap[inc.id];
                        const busy = submittingFeedbackId === inc.id;
                        return (
                          <div
                            key={inc.id}
                            className="p-3 rounded-btn bg-white border border-violet-200 space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link
                                  href={`/incidents/${inc.id}`}
                                  className="inline-flex items-center gap-1 font-mono font-semibold px-2 py-0.5 rounded bg-violet-100 text-violet-900 border border-violet-300 hover:bg-violet-200"
                                >
                                  {inc.id}
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                                <span className="font-semibold text-text">
                                  {inc.title}
                                </span>
                              </div>
                              {inc.outcome && (
                                <Badge variant="neutral" size="sm">
                                  {inc.outcome}
                                </Badge>
                              )}
                            </div>

                            <p className="text-text-muted leading-relaxed">
                              {inc.reason}
                            </p>

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant={fb === 'useful' ? 'primary' : 'secondary'}
                                disabled={busy || fb !== undefined}
                                leftIcon={<ThumbsUp className="w-3 h-3" />}
                                onClick={() =>
                                  handleCitationFeedback(inc.id, 'useful')
                                }
                              >
                                {fb === 'useful' ? 'Useful recall ✓' : 'Useful recall'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={
                                  fb === 'not_relevant' ? 'danger' : 'ghost'
                                }
                                disabled={busy || fb !== undefined}
                                leftIcon={<ThumbsDown className="w-3 h-3" />}
                                onClick={() =>
                                  handleCitationFeedback(inc.id, 'not_relevant')
                                }
                              >
                                {fb === 'not_relevant'
                                  ? 'Not relevant ✓'
                                  : 'Not relevant'}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted italic">
                      No related past incidents found in memory.
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          {!isMemoryColumn && (
            <div className="pt-3 border-t border-border text-xs text-text-muted italic">
              0 historical citations. Memory OFF cannot warn about past rollbacks or failed fixes.
            </div>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header + Learning Events Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text tracking-tight flex items-center gap-2.5">
            <Scale className="w-6 h-6 text-primary" />
            <span>Decision Memory</span>
          </h1>
          <p className="text-text-muted text-sm mt-1">
            Ask before repeating failed ideas, log team choices, and browse decision memory.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200 text-xs text-violet-900 font-medium"
            aria-label="Learning events retained"
          >
            <BrainCircuit className="w-4 h-4 text-memory" />
            <span>Learning events:</span>
            <span className="font-mono font-bold text-memory">
              {learningEventsCount}
            </span>
          </div>
        </div>
      </div>

      {/* Three-View Navigation Tabs: Ask | Log | Memory */}
      <div
        className="flex items-center gap-1 p-1 bg-surface border border-border rounded-card w-full sm:w-fit"
        role="tablist"
        aria-label="Decisions sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ask'}
          onClick={() => setActiveTab('ask')}
          className={clsx(
            'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-btn text-xs font-semibold transition-colors',
            activeTab === 'ask'
              ? 'bg-primary text-white shadow-xs'
              : 'text-text-muted hover:text-text hover:bg-surface-muted'
          )}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          onClick={() => setActiveTab('log')}
          className={clsx(
            'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-btn text-xs font-semibold transition-colors',
            activeTab === 'log'
              ? 'bg-primary text-white shadow-xs'
              : 'text-text-muted hover:text-text hover:bg-surface-muted'
          )}
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Log</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'memory'}
          onClick={() => setActiveTab('memory')}
          className={clsx(
            'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-btn text-xs font-semibold transition-colors',
            activeTab === 'memory'
              ? 'bg-primary text-white shadow-xs'
              : 'text-text-muted hover:text-text hover:bg-surface-muted'
          )}
        >
          <Library className="w-3.5 h-3.5" />
          <span>Memory ({decisions.length})</span>
        </button>
      </div>

      {/* ================= VIEW 1: ASK ================= */}
      {activeTab === 'ask' && (
        <div className="space-y-6">
          <Card
            className="border-violet-300 bg-violet-50/30 shadow-sm"
            padding="md"
            header={
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-violet-950">
                  <BrainCircuit className="w-4 h-4 text-memory" />
                  <span>Ask Decision Memory</span>
                </div>
                <MemoryToggle
                  enabled={memoryOn}
                  onChange={handleToggleMemory}
                  disabled={asking}
                />
              </div>
            }
          >
            <form onSubmit={handleAskSubmit} className="space-y-3">
              <textarea
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Propose a fix or change (e.g. Let's move our reporting data to MongoDB)..."
                aria-label="Proposed decision or fix"
                className="w-full text-sm p-3 bg-white border border-violet-200 rounded-btn focus-visible:outline-2 focus-visible:outline-primary placeholder:text-text-muted"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-text-muted font-medium mr-1">
                    Samples:
                  </span>
                  {sampleProposals.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setQuestion(sample)}
                      className="px-2.5 py-1 rounded-full bg-white border border-violet-200 text-violet-900 hover:bg-violet-100/70 transition-colors text-[11px] text-left"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={asking}
                  className="bg-memory hover:bg-violet-700 shrink-0"
                  leftIcon={<Sparkles className="w-4 h-4 text-white" />}
                >
                  Check Proposal
                </Button>
              </div>
            </form>
          </Card>

          {/* Ask Loading State */}
          {asking && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Skeleton height={220} />
              <Skeleton height={220} />
            </div>
          )}

          {/* Ask Error State */}
          {askError && !asking && (
            <Card padding="md" className="border-red-300 bg-red-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900">
                <div className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-danger shrink-0" />
                  <span>{askError}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => runAsk(question, true)}
                >
                  Retry
                </Button>
              </div>
            </Card>
          )}

          {/* Side-by-Side Comparison: Memory ON vs Memory OFF */}
          {!asking && (askResultOn || askResultOff) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {renderAskColumn(
                'Memory ON (Decisions + Incidents)',
                true,
                askResultOn,
                memoryOn
              )}
              {renderAskColumn(
                'Memory OFF (No Recalled Context)',
                false,
                askResultOff,
                !memoryOn
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= VIEW 2: LOG ================= */}
      {activeTab === 'log' && (
        <Card
          padding="md"
          header={
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary" />
              <span>Log a Team Decision</span>
            </div>
          }
        >
          <form onSubmit={handleLogSubmit} className="space-y-4 text-xs max-w-2xl">
            {logError && (
              <div className="p-3 rounded-btn bg-red-50 border border-red-200 text-red-800">
                {logError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="log-title" className="font-semibold text-text block">
                  Decision / Proposal <span className="text-danger">*</span>
                </label>
                <input
                  id="log-title"
                  type="text"
                  required
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  placeholder="e.g. Move reporting data to MongoDB"
                  className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="log-date" className="font-semibold text-text block">
                  Date
                </label>
                <input
                  id="log-date"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="log-service" className="font-semibold text-text block">
                  Service / Area
                </label>
                <select
                  id="log-service"
                  value={logService}
                  onChange={(e) => setLogService(e.target.value)}
                  className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
                >
                  <option value="checkout">checkout</option>
                  <option value="payments">payments</option>
                  <option value="search">search</option>
                  <option value="platform">platform</option>
                  <option value="reporting">reporting</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="log-outcome" className="font-semibold text-text block">
                  Outcome
                </label>
                <select
                  id="log-outcome"
                  value={logOutcome}
                  onChange={(e) => setLogOutcome(e.target.value as DecisionOutcome)}
                  className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
                >
                  <option value="worked">worked</option>
                  <option value="failed">failed</option>
                  <option value="mixed">mixed</option>
                  <option value="pending">outcome so far / unknown</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="log-context" className="font-semibold text-text block">
                Context
              </label>
              <textarea
                id="log-context"
                rows={2}
                value={logContext}
                onChange={(e) => setLogContext(e.target.value)}
                placeholder="What problem or constraints led to this proposal?"
                className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="log-rejected" className="font-semibold text-text block">
                Options Rejected
              </label>
              <input
                id="log-rejected"
                type="text"
                value={logRejected}
                onChange={(e) => setLogRejected(e.target.value)}
                placeholder="e.g. Raise RDS max_connections directly, blind pod restarts"
                className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="log-reason" className="font-semibold text-text block">
                Why (Reason) <span className="text-danger">*</span>
              </label>
              <textarea
                id="log-reason"
                rows={2}
                required
                value={logReason}
                onChange={(e) => setLogReason(e.target.value)}
                placeholder="Why did we choose this or why did the alternative fail?"
                className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="log-note" className="font-semibold text-text block">
                Outcome so far
              </label>
              <input
                id="log-note"
                type="text"
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder="What happened after the decision? Leave blank if not known yet."
                className="w-full px-3 py-2 bg-surface border border-border rounded-btn"
              />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={logging}
                leftIcon={<Plus className="w-4 h-4 text-white" />}
              >
                Retain Decision in Memory
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* ================= VIEW 3: MEMORY ================= */}
      {activeTab === 'memory' && (
        <div className="space-y-5">
          {/* Search & Filter */}
          <Card padding="sm">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter decision memory by title, service, or reason..."
                  aria-label="Filter decisions"
                  className="w-full text-xs pl-9 pr-3 py-2 bg-surface-muted border border-border rounded-btn focus-visible:outline-2 focus-visible:outline-primary"
                />
              </div>

              <select
                aria-label="Filter by outcome"
                value={outcomeFilter}
                onChange={(e) => setOutcomeFilter(e.target.value)}
                className="text-xs px-3 py-2 bg-surface-muted border border-border rounded-btn focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="all">All outcomes</option>
                <option value="worked">worked</option>
                <option value="failed">failed</option>
                <option value="mixed">mixed</option>
                <option value="pending">pending</option>
              </select>
            </div>
          </Card>

          {/* Loading State */}
          {loadingDecisions ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Skeleton height={180} />
              <Skeleton height={180} />
              <Skeleton height={180} />
            </div>
          ) : decisionsError ? (
            <Card padding="md" className="border-red-300 bg-red-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900">
                <span>{decisionsError}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setLoadingDecisions(true);
                    void loadDecisions();
                  }}
                >
                  Retry
                </Button>
              </div>
            </Card>
          ) : filteredDecisions.length === 0 ? (
            <EmptyState
              icon={<Scale className="w-8 h-8 text-text-muted" />}
              title="No decision memories found"
              description="Adjust your filters or log a new decision in the Log tab."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDecisions.map((dec) => (
                <Card
                  key={dec.id}
                  padding="md"
                  className="flex flex-col justify-between gap-3 hover:border-border-strong transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {getOutcomePill(dec.outcome)}
                      <span className="text-[11px] font-mono text-text-muted flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(dec.decided_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-text leading-snug">
                      {dec.title}
                    </h3>

                    <p className="text-xs text-text leading-relaxed">
                      <span className="font-semibold">Decision:</span>{' '}
                      {dec.decision}
                    </p>

                    {dec.context && (
                      <p className="text-xs text-text-muted leading-relaxed">
                        <span className="font-semibold text-text">Context:</span>{' '}
                        {dec.context}
                      </p>
                    )}

                    <p className="text-xs text-text-muted leading-relaxed">
                      <span className="font-semibold text-text">Reason:</span>{' '}
                      {dec.reason}
                    </p>

                    {(dec.options_rejected || []).length > 0 && (
                      <p className="text-xs text-text-muted leading-relaxed">
                        <span className="font-semibold text-text">Rejected:</span>{' '}
                        {dec.options_rejected?.join(', ')}
                      </p>
                    )}

                    {dec.outcome_summary && (
                      <p className="text-xs text-text-muted leading-relaxed">
                        <span className="font-semibold text-text">Outcome so far:</span>{' '}
                        {dec.outcome_summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-primary font-semibold">
                        {dec.id}
                      </span>
                      <Badge variant="neutral" size="sm">
                        {dec.service}
                      </Badge>
                    </div>

                    {dec.source_incident_id && (
                      <Link
                        href={`/incidents/${dec.source_incident_id}`}
                        className="inline-flex items-center gap-1 font-mono px-2 py-0.5 rounded bg-violet-100 text-violet-800 border border-violet-200 hover:bg-violet-200"
                      >
                        {dec.source_incident_id}
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
