'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BrainCircuit, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { requestPasswordReset } from '@/lib/auth';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);
    setDevToken(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(identifier.trim());
      setMessage(res.message);
      if (res.reset_token) {
        setDevToken(res.reset_token);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process recovery request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#F5F3FF]/70 via-white to-[#F8FAFC] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl sm:p-9">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold text-slate-900">Precedent</span>
        </Link>

        <h1 className="mt-7 text-2xl font-semibold text-slate-900">Forgot Password</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your company email or employee ID to request a password reset token.
        </p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800">
            <p>{message}</p>
            {devToken && (
              <p className="mt-2">
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="font-semibold text-indigo-700 underline"
                >
                  Continue to Reset Password &rarr;
                </Link>
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-identifier" className="block text-xs font-semibold text-slate-700">
              Employee Email or Employee ID
            </label>
            <input
              id="forgot-identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="alex@precedent.dev or EMP-1042"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <Button
            type="submit"
            size="md"
            isLoading={submitting}
            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
            leftIcon={<KeyRound className="h-4 w-4 text-white" />}
          >
            Request Reset
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between text-xs text-slate-600">
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">
            &larr; Back to Sign In
          </Link>
          <Link href="/reset-password" className="font-medium text-slate-600 hover:underline">
            Have a reset token?
          </Link>
        </div>
      </section>
    </main>
  );
}
