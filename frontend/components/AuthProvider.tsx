'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  EmployeeProfile,
  fetchCurrentEmployee,
  logoutEmployee,
} from '@/lib/auth';
import { useDemoModeStatus } from '@/components/demo-mode-context';

interface AuthContextValue {
  employee: EmployeeProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  refreshSession: () => Promise<EmployeeProfile | null>;
  setEmployeeSession: (employee: EmployeeProfile) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_ROUTES = new Set([
  '/',
  '/login',
  '/register',
  '/signup',
  '/forgot-password',
  '/reset-password',
]);

const AUTH_ONLY_ENTRY_ROUTES = new Set([
  '/login',
  '/register',
  '/signup',
  '/forgot-password',
  '/reset-password',
]);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isDemo = useDemoModeStatus();
  const [employee, setEmployee] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    const current = await fetchCurrentEmployee();
    setEmployee(current);
    setLoading(false);
    return current;
  }, []);

  useEffect(() => {
    let active = true;
    fetchCurrentEmployee()
      .then((current) => {
        if (!active) return;
        setEmployee(current);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void refreshSession();
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [refreshSession]);

  const setEmployeeSession = useCallback((next: EmployeeProfile) => {
    setEmployee(next);
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    await logoutEmployee();
    setEmployee(null);
    router.replace('/login');
  }, [router]);

  useEffect(() => {
    if (loading) return;

    const isPublic = PUBLIC_ROUTES.has(pathname);
    const isDemoRoute = pathname === '/demo';
    const isAuthEntry = AUTH_ONLY_ENTRY_ROUTES.has(pathname);

    if (isDemo) {
      return;
    }

    if (!employee && !isPublic && !isDemoRoute) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (employee && isAuthEntry) {
      router.replace('/dashboard');
    }
  }, [employee, isDemo, loading, pathname, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      employee,
      loading,
      isAuthenticated: Boolean(employee),
      refreshSession,
      setEmployeeSession,
      signOut,
    }),
    [employee, loading, refreshSession, setEmployeeSession, signOut]
  );

  const isProtected = !PUBLIC_ROUTES.has(pathname) && pathname !== '/demo';
  if (isProtected && !isDemo && (loading || !employee)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-text-muted">
        Verifying employee session...
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
