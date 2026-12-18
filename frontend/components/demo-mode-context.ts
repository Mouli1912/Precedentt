'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';
import {
  DEMO_MODE_CHANGE_EVENT,
  isDemoMode,
} from '@/lib/demo-mode';

export interface DemoModeContextValue {
  isDemo: boolean;
  resetKey: number;
  enterDemo: () => void;
  exitDemo: () => void;
  resetDemo: () => void;
}

export const DemoModeContext = createContext<DemoModeContextValue | null>(null);

function subscribeToDemoMode(onChange: () => void): () => void {
  window.addEventListener(DEMO_MODE_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(DEMO_MODE_CHANGE_EVENT, onChange);
}

export function useDemoModeStatus(): boolean {
  return useSyncExternalStore(subscribeToDemoMode, isDemoMode, () => false);
}

export function useDemoMode(): DemoModeContextValue {
  const context = useContext(DemoModeContext);
  if (!context) {
    throw new Error('useDemoMode must be used within DemoModeProvider.');
  }
  return context;
}
