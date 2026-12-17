'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  DEFAULT_DEMO_MODE,
  getCurrentUser,
  setRuntimeDemoMode,
} from './api';
import type { AuthUser } from './api';

export type UserRole = 'admin' | 'SRE' | 'viewer';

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
    role: 'admin',
    description: 'Full access, including user and role administration',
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
    role: 'SRE',
    description: 'Operational access for incident response and decision updates',
    dotColor: 'bg-sky-500',
    badgeColor: 'text-sky-700 bg-sky-50 border-sky-200',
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
    role: 'viewer',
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
  user: AuthUser | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  clearUser: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const DEMO_STORAGE_KEY = 'precedent_demo_mode';
const ROLE_STORAGE_KEY = 'precedent_user_role';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [demoMode, setDemoModeState] = useState<boolean>(DEFAULT_DEMO_MODE);
  const [previewRole, setPreviewRole] = useState<UserRole>('SRE');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      setUser(await getCurrentUser());
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Hydrate persisted preferences on client mount
  useEffect(() => {
    let cancelled = false;
    void refreshAuth().catch(() => {
      if (!cancelled) setAuthLoading(false);
    });
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const savedDemo = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (savedDemo === 'true' || savedDemo === 'false') {
          const parsed = savedDemo === 'true';
          setRuntimeDemoMode(parsed);
          setDemoModeState(parsed);
        }
        const savedRole = window.localStorage.getItem(ROLE_STORAGE_KEY);
        if (savedRole && ROLE_OPTIONS.some((r) => r.role === savedRole)) {
          setPreviewRole(savedRole as UserRole);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshAuth]);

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
    if (!demoMode) return;
    setPreviewRole(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // ignore storage errors
    }
  }, [demoMode]);

  const role = demoMode ? previewRole : user?.role ?? 'viewer';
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
      user,
      authLoading,
      refreshAuth,
      clearUser: () => setUser(null),
    }),
    [demoMode, setDemoMode, toggleDemoMode, role, setRole, roleMeta, user, authLoading, refreshAuth]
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
