'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { logOut } from '@/lib/api';
import { useAppContext } from '@/lib/app-context';

const roleDescriptions = {
  admin: 'Full access, including user and role administration.',
  SRE: 'Operational access for incident response and decision updates.',
  viewer: 'Read-only access across incidents, deploys, and memory.',
};

export default function ProfilePage() {
  const router = useRouter();
  const { user, authLoading, clearUser } = useAppContext();
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

  async function handleLogout() {
    setSigningOut(true);
    setError('');
    try {
      await logOut();
      clearUser();
      router.replace('/login');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to log out.');
      setSigningOut(false);
    }
  }

  if (authLoading || !user) {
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
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0">{user.email}</dd>
          </div>
          <div className="py-4 sm:flex sm:items-center">
            <dt className="w-36 text-sm text-text-muted">Role</dt>
            <dd className="mt-1 text-sm font-medium text-text sm:mt-0 capitalize">{user.role}</dd>
          </div>
        </dl>
        <p className="text-sm text-text-muted mt-2">{roleDescriptions[user.role]}</p>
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
