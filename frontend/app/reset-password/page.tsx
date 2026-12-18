'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BrainCircuit, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { completePasswordReset } from '@/lib/auth';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const qToken = params.get('token');
      if (qToken) setToken(qToken);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await completePasswordReset(token.trim(), newPassword, confirmPassword);
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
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

        <h1 className="mt-7 text-2xl font-semibold text-slate-900">Reset Password</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your single-use recovery token and choose a new password.
        </p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800">
            <p className="font-medium">{successMsg}</p>
            <p className="mt-2">
              <Link href="/login" className="font-semibold text-indigo-700 underline">
                Sign in with your new password &rarr;
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-token" className="block text-xs font-semibold text-slate-700">
              Reset Token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your recovery token"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <div>
            <label htmlFor="reset-password" className="block text-xs font-semibold text-slate-700">
              New Password (minimum 8 characters)
            </label>
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <div>
            <label htmlFor="reset-confirm" className="block text-xs font-semibold text-slate-700">
              Confirm New Password
            </label>
            <input
              id="reset-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <Button
            type="submit"
            size="md"
            isLoading={submitting}
            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
            leftIcon={<CheckCircle2 className="h-4 w-4 text-white" />}
          >
            Update Password
          </Button>
        </form>
      </section>
    </main>
  );
}
