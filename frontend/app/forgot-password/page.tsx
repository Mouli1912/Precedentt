'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BrainCircuit, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react';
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

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your company email address or Employee ID.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset(trimmed);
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
            <p className="text-xs text-[#475569]">Account Recovery</p>
          </div>
        </Link>

        <h1 className="mt-7 font-sans text-2xl font-bold tracking-tight text-[#0F172A]">
          Forgot Password
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Enter your company email or Employee ID to receive a password reset link.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>{message}</p>
            </div>
            {devToken && (
              <p className="mt-2.5 pl-6">
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="font-semibold text-[#6528F5] underline"
                >
                  Continue to Reset Password &rarr;
                </Link>
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-identifier" className="block text-xs font-semibold text-[#0F172A]">
              Employee Email or Employee ID
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="forgot-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="alex@precedent.dev or EMP-1042"
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pl-10 pr-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
              />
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
              <KeyRound className="h-4 w-4" />
            )}
            <span>{submitting ? 'Sending reset link...' : 'Send Reset Instructions'}</span>
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-[#F1F5F9] pt-5 text-xs text-[#475569]">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-medium text-[#6528F5] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
          <Link href="/reset-password" className="font-medium text-[#475569] hover:text-[#0F172A] hover:underline">
            Have a reset token?
          </Link>
        </div>
      </section>
    </main>
  );
}
