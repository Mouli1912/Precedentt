'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearDemoSession,
  enterDemoMode,
  resetDemoData,
} from '@/lib/demo-mode';
import { DemoModeContext, useDemoModeStatus } from '@/components/demo-mode-context';

export function DemoModeProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [resetKey, setResetKey] = useState(0);
  const isDemo = useDemoModeStatus();

  const enterDemo = useCallback(() => {
    enterDemoMode();
    router.push('/demo');
  }, [router]);

  const exitDemo = useCallback(() => {
    clearDemoSession();
    router.replace('/');
  }, [router]);

  const resetDemo = useCallback(() => {
    resetDemoData();
    setResetKey((current) => current + 1);
    router.replace('/demo');
  }, [router]);

  const value = useMemo(
    () => ({ isDemo, resetKey, enterDemo, exitDemo, resetDemo }),
    [isDemo, resetKey, enterDemo, exitDemo, resetDemo]
  );

  return <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>;
}
