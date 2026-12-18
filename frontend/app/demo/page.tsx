'use client';

import React, { useEffect } from 'react';
import IncidentOverview from '@/components/IncidentOverview';
import { enterDemoMode, isDemoMode } from '@/lib/demo-mode';
import { useDemoModeStatus } from '@/components/demo-mode-context';

export default function DemoPage() {
  const isDemo = useDemoModeStatus();

  useEffect(() => {
    if (!isDemoMode()) {
      enterDemoMode();
    }
  }, []);

  if (!isDemo) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-text-muted">
        Initializing isolated demo workspace...
      </div>
    );
  }

  return <IncidentOverview mode="dashboard" />;
}
