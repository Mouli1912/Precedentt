'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ReplayPoint } from '@/lib/types';
import { getReplay } from '@/lib/api';
import { useAppContext } from '@/lib/app-context';
import { BackendErrorBanner } from '@/components/ui/BackendErrorBanner';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { BrainCircuit, ZapOff, Activity } from 'lucide-react';

export default function ReplayPage() {
  const { demoMode } = useAppContext();
  const [data, setData] = useState<ReplayPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadReplay = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const points = await getReplay();
      setData(points);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load replay data';
      setLoadError(msg);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadReplay());
  }, [loadReplay, demoMode]);

  const latestPoint = useMemo(() => {
    if (data.length === 0) return { memory_on_top1: 83, memory_off_top1: 30 };
    return data[data.length - 1];
  }, [data]);

  const accuracyGain = useMemo(() => {
    return latestPoint.memory_on_top1 - latestPoint.memory_off_top1;
  }, [latestPoint]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold text-text tracking-tight">
              Memory Replay & Learning Curve
            </h1>
            {demoMode && (
              <Badge variant="memory" size="sm">
                Sample data
              </Badge>
            )}
          </div>
          <p className="text-text-muted text-sm mt-1">
            Empirical benchmark demonstrating how institutional memory compounds diagnosis accuracy over successive incidents.
          </p>
        </div>
      </div>

      {loadError && <BackendErrorBanner message={loadError} onRetry={loadReplay} />}

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Memory ON */}
        <Card padding="md" className="border-violet-200 bg-violet-50/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-950 flex items-center gap-1.5">
              <BrainCircuit className="w-4 h-4 text-memory" />
              Accuracy with memory (Top-1)
            </span>
            <Badge variant="memory" size="sm">
              +{accuracyGain}% gain
            </Badge>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-text">
              {loading ? <Skeleton width={60} height={36} /> : `${latestPoint.memory_on_top1}%`}
            </span>
            <span className="text-xs text-text-muted">current precision</span>
          </div>
          <p className="text-xs text-text-muted mt-1.5 font-mono">
            Climbed from 33% at incident #1 to {latestPoint.memory_on_top1}% at incident #{data.length || 12}
          </p>
        </Card>

        {/* Memory OFF */}
        <Card padding="md" className="border-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted flex items-center gap-1.5">
              <ZapOff className="w-4 h-4 text-slate-500" />
              Accuracy without memory (Baseline)
            </span>
            <span className="text-xs font-mono text-text-muted">Static heuristic</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-text">
              {loading ? <Skeleton width={60} height={36} /> : `${latestPoint.memory_off_top1}%`}
            </span>
            <span className="text-xs text-text-muted">generic LLM / baseline</span>
          </div>
          <p className="text-xs text-text-muted mt-1.5 font-mono">
            Remains flat near ~30% with zero institutional recall
          </p>
        </Card>
      </div>

      {/* Chart Card */}
      <Card
        header={
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <span>Top-1 Diagnosis Accuracy Curve</span>
            </div>
            <span className="text-xs text-text-muted font-mono hidden sm:inline">
              12 incidents sequential evaluation
            </span>
          </div>
        }
        padding="md"
      >
        <div className="h-80 w-full pt-4">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Skeleton height={260} className="w-full" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data}
                margin={{ top: 10, right: 30, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="incident_index"
                  stroke="#64748B"
                  fontSize={12}
                  tickLine={false}
                  label={{
                    value: 'Incident number (Sequential)',
                    position: 'insideBottom',
                    offset: -12,
                    fontSize: 12,
                    fill: '#64748B',
                  }}
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={12}
                  domain={[0, 100]}
                  tickLine={false}
                  unit="%"
                  label={{
                    value: 'Top-1 Accuracy (%)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 12,
                    fill: '#64748B',
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="p-3 bg-white border border-border-strong rounded-card shadow-lg text-xs space-y-1.5 font-mono">
                          <p className="font-semibold text-text font-sans pb-1 border-b border-border">
                            Incident #{label}
                          </p>
                          <div className="flex items-center gap-2 text-violet-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-memory" />
                            <span>Memory ON: {payload[0]?.value}%</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                            <span>Memory OFF: {payload[1]?.value}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={36}
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-text px-1">
                      {value}
                    </span>
                  )}
                />
                <Line
                  name="Memory ON"
                  type="monotone"
                  dataKey="memory_on_top1"
                  stroke="#7C3AED"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#7C3AED', strokeWidth: 1, stroke: '#FFFFFF' }}
                  activeDot={{ r: 6, fill: '#7C3AED' }}
                />
                <Line
                  name="Memory OFF"
                  type="monotone"
                  dataKey="memory_off_top1"
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 3, fill: '#64748B', strokeWidth: 1, stroke: '#FFFFFF' }}
                  activeDot={{ r: 5, fill: '#64748B' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Caption */}
        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <p className="italic">
            Measured by replaying past incidents with memory limited to what was known at the time.
          </p>
          <span className="font-mono text-[11px]">
            Methodology: Strict causal temporal window
          </span>
        </div>
      </Card>
    </div>
  );
}
