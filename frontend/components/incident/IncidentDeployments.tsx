'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, GitCommit, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { listDeploys, simulateDeploy } from '@/lib/api';
import type { DeployItem } from '@/lib/types';

export function IncidentDeployments({ service }: { service: string }) {
  const { success, warning, error: toastError } = useToast();
  const [deploys, setDeploys] = useState<DeployItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [files, setFiles] = useState('config/database.yaml, src/db/pool.ts');
  const [configKeys, setConfigKeys] = useState('db.pool.max_connections');
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    let active = true;
    listDeploys()
      .then((items) => {
        if (active) setDeploys(items.filter((item) => item.service === service));
      })
      .catch((cause: unknown) => {
        console.error('Failed to load incident-related deploys', cause);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [service]);

  const recentDeploys = useMemo(
    () => [...deploys].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 3),
    [deploys]
  );

  const handleAnalyze = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setAnalyzing(true);
      const result = await simulateDeploy({
        service,
        files: files.split(',').map((item) => item.trim()).filter(Boolean),
        config_keys: configKeys.split(',').map((item) => item.trim()).filter(Boolean),
      });
      setDeploys((current) => [result, ...current]);
      setShowForm(false);
      if (result.warning) {
        warning('Pre-mortem warning', `This change resembles ${result.warning.precedent_id}.`);
      } else {
        success('Deploy analyzed', 'No known historical risk matched this change.');
      }
    } catch (cause) {
      console.error('Failed to analyze proposed deploy', cause);
      toastError('Deploy analysis failed', 'Could not analyze this change.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <Card
      padding="md"
      header={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitCommit className="h-4 w-4 text-primary" />
            <span>Deploys for {service}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowForm((open) => !open)}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            Analyze a deploy
          </Button>
        </div>
      }
    >
      {showForm && (
        <form onSubmit={handleAnalyze} className="mb-4 space-y-3 rounded-lg border border-border bg-surface-muted p-3">
          <label className="block text-xs font-medium text-text">
            Changed files
            <input
              value={files}
              onChange={(event) => setFiles(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs text-text"
            />
          </label>
          <label className="block text-xs font-medium text-text">
            Config keys
            <input
              value={configKeys}
              onChange={(event) => setConfigKeys(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs text-text"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={analyzing}>
              Analyze change
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-text-muted">Loading deployment history…</p>
      ) : loadError ? (
        <p className="text-xs text-danger">Deployment history could not be loaded.</p>
      ) : recentDeploys.length === 0 ? (
        <p className="text-xs text-text-muted">No related deployments found for this service.</p>
      ) : (
        <div className="divide-y divide-border">
          {recentDeploys.map((deploy) => (
            <div key={deploy.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-text">{deploy.id}</span>
                <Badge
                  variant={deploy.status === 'warning'
                    ? 'warning'
                    : deploy.status === 'rolled_back'
                      ? 'neutral'
                      : 'success'}
                  size="sm"
                >
                  {deploy.status === 'warning'
                    ? 'Risk found'
                    : deploy.status === 'rolled_back'
                      ? 'Rolled back'
                      : 'Healthy'}
                </Badge>
                <span className="text-xs text-text-muted">
                  {new Date(deploy.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                <span className="font-mono">{deploy.commit}</span>
                {' · '}
                {deploy.changed_files.join(', ')}
              </p>
              {deploy.warning && (
                <div className="mt-2 flex items-start gap-2 rounded-md bg-warning-soft p-2 text-xs text-text">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                  <span className="min-w-0 flex-1">{deploy.warning.message}</span>
                  <Link href={`/incidents/${deploy.warning.precedent_id}`} className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {deploy.warning.precedent_id}
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <Link href="/deploys" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
        View all deployment audits
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </Card>
  );
}
