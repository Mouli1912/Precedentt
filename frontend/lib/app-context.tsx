'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { DEFAULT_DEMO_MODE, setRuntimeDemoMode } from './api';

export type UserRole = 'SRE Primary' | 'SRE Secondary' | 'Manager' | 'Viewer';

export interface RolePermissions {
  canFireAlert: boolean;
  canResolveIncident: boolean;
  canTriageFeedback: boolean;
  canCorrectMemory: boolean;
  canSimulateDeploy: boolean;
  canLogDecision: boolean;
  canDecisionFeedback: boolean;
}

export interface RoleMeta {
  role: UserRole;
  description: string;
  dotColor: string;
  badgeColor: string;
  permissions: RolePermissions;
}

export const ROLE_OPTIONS: RoleMeta[] = [
  {
    role: 'SRE Primary',
    description: 'Full triage, feedback, memory edits & incident resolution',
    dotColor: 'bg-emerald-500',
    badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    permissions: {
      canFireAlert: true,
      canResolveIncident: true,
      canTriageFeedback: true,
      canCorrectMemory: true,
      canSimulateDeploy: true,
      canLogDecision: true,
      canDecisionFeedback: true,
    },
  },
  {
    role: 'SRE Secondary',
    description: 'Triage feedback, memory corrections & deploy simulations',
    dotColor: 'bg-sky-500',
    badgeColor: 'text-sky-700 bg-sky-50 border-sky-200',
    permissions: {
      canFireAlert: false,
      canResolveIncident: false,
      canTriageFeedback: true,
      canCorrectMemory: true,
      canSimulateDeploy: true,
      canLogDecision: false,
      canDecisionFeedback: true,
    },
  },
  {
    role: 'Manager',
    description: 'Decision logging, feedback & reliability oversight',
    dotColor: 'bg-amber-500',
    badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
    permissions: {
      canFireAlert: false,
      canResolveIncident: false,
      canTriageFeedback: false,
      canCorrectMemory: false,
      canSimulateDeploy: false,
      canLogDecision: true,
      canDecisionFeedback: true,
    },
  },
  {
    role: 'Viewer',
    description: 'Read-only access across incidents, deploys & memory',
    dotColor: 'bg-slate-400',
    badgeColor: 'text-slate-600 bg-slate-100 border-slate-200',
    permissions: {
      canFireAlert: false,
      canResolveIncident: false,
      canTriageFeedback: false,
      canCorrectMemory: false,
      canSimulateDeploy: false,
      canLogDecision: false,
      canDecisionFeedback: false,
    },
  },
];

interface AppContextValue {
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  toggleDemoMode: () => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  roleMeta: RoleMeta;
  permissions: RolePermissions;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const DEMO_STORAGE_KEY = 'precedent_demo_mode';
const ROLE_STORAGE_KEY = 'precedent_user_role';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [demoMode, setDemoModeState] = useState<boolean>(DEFAULT_DEMO_MODE);
  const [role, setRoleState] = useState<UserRole>('SRE Primary');

  // Hydrate persisted preferences on client mount
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const savedDemo = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (savedDemo === 'true' || savedDemo === 'false') {
          const parsed = savedDemo === 'true';
          setRuntimeDemoMode(parsed);
          setDemoModeState(parsed);
        }
        const savedRole = window.localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
        if (savedRole && ROLE_OPTIONS.some((r) => r.role === savedRole)) {
          setRoleState(savedRole);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setDemoMode = useCallback((enabled: boolean) => {
    setRuntimeDemoMode(enabled);
    setDemoModeState(enabled);
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDemoMode = useCallback(() => {
    setDemoModeState((prev) => {
      const next = !prev;
      setRuntimeDemoMode(next);
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // ignore storage errors
    }
  }, []);

  const roleMeta = useMemo(
    () => ROLE_OPTIONS.find((r) => r.role === role) || ROLE_OPTIONS[0],
    [role]
  );

  const value = useMemo(
    () => ({
      demoMode,
      setDemoMode,
      toggleDemoMode,
      role,
      setRole,
      roleMeta,
      permissions: roleMeta.permissions,
    }),
    [demoMode, setDemoMode, toggleDemoMode, role, setRole, roleMeta]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return ctx;
}
