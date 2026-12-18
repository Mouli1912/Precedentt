'use client';

import React from 'react';
import Link from 'next/link';
import { DecisionRecord } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Scale, ArrowUpRight, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

export interface DecisionsContextPanelProps {
  decisions: DecisionRecord[];
}

export const DecisionsContextPanel: React.FC<DecisionsContextPanelProps> = ({
  decisions,
}) => {
  if (!decisions || decisions.length === 0) {
    return null;
  }

  const getOutcomeBadge = (outcome: DecisionRecord['outcome']) => {
    switch (outcome) {
      case 'worked':
        return (
          <Badge variant="success" size="sm" icon={<CheckCircle2 className="w-3 h-3" />}>
            Worked
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="danger" size="sm" icon={<XCircle className="w-3 h-3" />}>
            Failed
          </Badge>
        );
      case 'mixed':
        return (
          <Badge variant="warning" size="sm" icon={<AlertTriangle className="w-3 h-3" />}>
            Mixed
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral" size="sm">
            Pending
          </Badge>
        );
    }
  };

  return (
    <div className="rounded-card border border-amber-200/80 bg-amber-50/40 shadow-sm overflow-hidden">
      <div className="px-4 py-3 bg-amber-50/80 border-b border-amber-200/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-amber-600 text-white flex items-center justify-center shrink-0">
            <Scale className="w-3.5 h-3.5" />
          </div>
          <h3 className="font-semibold text-text text-sm tracking-tight">
            Related past decisions
          </h3>
          <Badge variant="warning" size="sm">
            {decisions.length} decision{decisions.length > 1 ? 's' : ''}
          </Badge>
        </div>

        <Link
          href="/decision-memory"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Open Decision Memory</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="divide-y divide-amber-200/50">
        {decisions.map((dec) => (
          <div key={dec.id} className="p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-semibold px-2 py-0.5 rounded bg-white text-text border border-amber-200">
                  {dec.id}
                </span>
                <span className="font-semibold text-text">{dec.title}</span>
              </div>
              <div className="flex items-center gap-2">
                {getOutcomeBadge(dec.outcome)}
                {dec.source_incident_id && (
                  <Link
                    href={`/incidents/${dec.source_incident_id}`}
                    className="font-mono text-[11px] px-2 py-0.5 rounded bg-violet-100 text-violet-800 border border-violet-200 hover:bg-violet-200 transition-colors"
                  >
                    from {dec.source_incident_id}
                  </Link>
                )}
              </div>
            </div>

            <p className="text-text leading-relaxed">
              <span className="font-semibold">Decision:</span> {dec.decision}
            </p>
            <p className="text-text-muted leading-relaxed">
              <span className="font-semibold text-text">Why:</span> {dec.reason}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
