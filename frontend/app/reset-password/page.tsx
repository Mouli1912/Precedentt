'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import {
  completePasswordReset,
  getPasswordStrengthScore,
  validatePasswordStrength,
} from '@/lib/auth';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const strength = useMemo(() => getPasswordStrengthScore(newPassword), [newPassword]);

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

    if (!token.trim()) {
      setErrorMsg('Please enter your password reset token.');
      return;
    }
    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      setErrorMsg(strengthError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await completePasswordReset(token.trim(), newPassword, confirmPassword);
      setSuccessMsg(res.message);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const strengthColors = [
    'bg-slate-200',
    'bg-rose-500',
    'bg-amber-500',
    'bg-emerald-500',
    'bg-[#6528F5]',
  ];

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F3FF] px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-[#6528F5]/5 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#6528F5]/8 blur-3xl"
      />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-[#E6E0FF] bg-[#FFFFFF] p-7 shadow-[0_24px_60px_-15px_rgba(101,40,245,0.14)] sm:p-9">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6528F5] text-[#FFFFFF] shadow-sm">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold leading-tight text-[#0F172A]">Precedent</p>
            <p className="text-xs text-[#475569]">Password Recovery</p>
          </div>
        </Link>

        <h1 className="mt-7 font-sans text-2xl font-bold tracking-tight text-[#0F172A]">
          Reset Password
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Enter your single-use recovery token and choose a new password.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p className="font-medium">{successMsg}</p>
            </div>
            <p className="mt-2.5 pl-6">
              <Link href="/login?reset=1" className="font-semibold text-[#6528F5] underline">
                Sign in with your new password &rarr;
              </Link>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-token" className="block text-xs font-semibold text-[#0F172A]">
              Reset Token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your recovery token"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 font-mono text-xs text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
            />
          </div>

          <div>
            <label htmlFor="reset-password" className="block text-xs font-semibold text-[#0F172A]">
              New Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="reset-password"
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower & number"
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pl-10 pr-11 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:text-[#0F172A]"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {newPassword && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= step ? strengthColors[strength.score] : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-[#475569]">
                Password strength: <span className="font-semibold text-[#0F172A]">{strength.label}</span>
              </p>
            </div>
          )}

          <div>
            <label htmlFor="reset-confirm" className="block text-xs font-semibold text-[#0F172A]">
              Confirm New Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="reset-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pl-10 pr-11 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:text-[#0F172A]"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6528F5] px-4 text-sm font-semibold text-[#FFFFFF] shadow-sm transition-all hover:bg-[#551EE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6528F5] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>{submitting ? 'Updating password...' : 'Update Password'}</span>
          </button>
        </form>

        <div className="mt-6 border-t border-[#F1F5F9] pt-5 text-center text-xs text-[#475569]">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-medium text-[#6528F5] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
