'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, Cpu } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAppContext } from '@/lib/app-context';

export interface BackendErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

export const BackendErrorBanner: React.FC<BackendErrorBannerProps> = ({
  message,
  onRetry,
}) => {
  const { setDemoMode } = useAppContext();

  return (
    <div
      role="alert"
      className="p-4 rounded-card bg-red-50 border border-red-200 text-red-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 text-xs">
        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-red-900">Backend Unreachable</p>
          <p className="text-red-800 mt-0.5">{message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={onRetry}
          >
            Retry
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Cpu className="w-3.5 h-3.5" />}
          onClick={() => setDemoMode(true)}
        >
          Turn Demo Mode ON
        </Button>
      </div>
    </div>
  );
};
