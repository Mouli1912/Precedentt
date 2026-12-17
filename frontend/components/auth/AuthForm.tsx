'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useAppContext } from '@/lib/app-context';
import { logIn, signUp } from '@/lib/api';
import { Button } from '@/components/ui/Button';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const { refreshAuth } = useAppContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isSignup = mode === 'signup';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isSignup) await signUp(email, password);
      else await logIn(email, password);
      await refreshAuth();
      router.push('/profile');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="w-full max-w-md mx-auto mt-10">
      <div className="bg-surface border border-border rounded-card shadow-card p-7">
        <h1 className="text-xl font-semibold text-text">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-sm text-text-muted mt-1">
          {isSignup
            ? 'Sign up for Precedent. New accounts have viewer access.'
            : 'Log in to your Precedent account.'}
        </p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium text-text" htmlFor={`${mode}-email`}>
            Email
            <input
              id={`${mode}-email`}
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-btn border border-border bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium text-text" htmlFor={`${mode}-password`}>
            Password
            <input
              id={`${mode}-password`}
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-btn border border-border bg-white px-3 py-2 text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-btn bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" isLoading={submitting}>
            {isSignup ? 'Create account' : 'Log in'}
          </Button>
        </form>
        <p className="text-sm text-text-muted mt-5 text-center">
          {isSignup ? 'Already have an account? ' : 'New to Precedent? '}
          <Link
            href={isSignup ? '/login' : '/signup'}
            className="font-medium text-primary hover:underline"
          >
            {isSignup ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </section>
  );
}
