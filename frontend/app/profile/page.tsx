'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { useAuth } from '@/components/AuthProvider';
import { useDemoMode } from '@/components/demo-mode-context';

export default function ProfilePage() {
  const { isDemo } = useDemoMode();
  const { employee, loading, signOut } = useAuth();
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    setError('');
    try {
      await signOut();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to log out.');
      setSigningOut(false);
    }
  }

  if (isDemo) {
    return (
      <section className="w-full max-w-2xl mx-auto mt-8">
        <div className="bg-surface border border-border rounded-card shadow-card p-7">
          <h1 className="text-2xl font-semibold text-text">Demo profile</h1>
          <p className="mt-2 text-sm text-text-muted">
            Demo sessions use isolated sample data and do not have a real employee account.
          </p>
          <Link href="/demo" className="mt-6 inline-flex text-sm font-medium text-primary hover:underline">
            Back to demo
          </Link>
        </div>
      </section>
    );
  }

  if (loading || !employee) {
    return <p className="text-sm text-text-muted py-10 text-center">Loading profile…</p>;
  }

  return (
    <section className="w-full max-w-2xl mx-auto mt-8">
      <div className="bg-surface border border-border rounded-card shadow-card p-7">
        <p className="text-xs uppercase tracking-wider font-semibold text-text-muted">Account</p>
        <h1 className="text-2xl font-semibold text-text mt-1">Profile</h1>
        <dl className="mt-7 divide-y divide-border">
          <div className="py-4 sm:flex sm:items-center">
            <dt className="w-36 text-sm text-text-muted">Email</dt>
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0">{employee.email}</dd>
          </div>
          <div className="py-4 sm:flex sm:items-center">
            <dt className="w-36 text-sm text-text-muted">Role</dt>
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0">{employee.role}</dd>
          </div>
          <div className="py-4 sm:flex sm:items-center">
            <dt className="w-36 text-sm text-text-muted">Employee ID</dt>
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0">{employee.employee_id}</dd>
          </div>
          <div className="py-4 sm:flex sm:items-center">
            <dt className="w-36 text-sm text-text-muted">Team</dt>
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0">{employee.team}</dd>
          </div>
        </dl>
        {error && (
          <p role="alert" className="mt-5 rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-7 flex items-center justify-between border-t border-border pt-5">
          <Link href="/" className="text-sm font-medium text-primary hover:underline">
            Back to app
          </Link>
          <Button variant="secondary" onClick={handleLogout} isLoading={signingOut}>
            Log out
          </Button>
        </div>
      </div>
    </section>
  );
}
