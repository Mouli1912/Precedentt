'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { loginEmployee } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const { setEmployeeSession } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('registered') === '1') {
        setSuccessMsg('Account created successfully. Sign in with your email or Employee ID.');
      } else if (params.get('reset') === '1') {
        setSuccessMsg('Your password has been updated. Sign in with your new password.');
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setErrorMsg('Please enter your email address or Employee ID.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginEmployee({
        identifier: trimmedIdentifier,
        password,
        remember_me: rememberMe,
      });
      setSuccessMsg('Signed in successfully. Redirecting to dashboard...');
      setEmployeeSession(session.employee);
      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get('next');
      router.replace(nextPath && nextPath.startsWith('/') ? nextPath : '/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F3FF] px-4 py-10 sm:px-6">
      {/* Subtle decorative lavender background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-[#6528F5]/5 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#6528F5]/8 blur-3xl"
      />

      {/* Single Centered Two-Column Card */}
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-[#E6E0FF] bg-[#FFFFFF] shadow-[0_24px_60px_-15px_rgba(101,40,245,0.14)] lg:grid-cols-2 lg:divide-x lg:divide-[#ECE8FF]">
        {/* Left Section: Employee Sign In */}
        <section className="flex flex-col justify-between bg-[#FFFFFF] p-7 sm:p-11 lg:p-12">
          <div>
            {/* Brand Header */}
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6528F5] text-[#FFFFFF] shadow-sm">
                <BrainCircuit className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[15px] font-bold leading-tight text-[#0F172A]">Precedent</p>
                <p className="text-xs text-[#475569]">Employee Workspace</p>
              </div>
            </Link>

            {/* Heading */}
            <div className="mt-8">
              <h1 className="font-sans text-3xl font-bold tracking-tight text-[#0F172A]">
                Employee Sign In
              </h1>
              <p className="mt-1.5 text-sm text-[#475569]">
                Access your account to continue
              </p>
            </div>

            {successMsg && (
              <div
                role="status"
                className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
              {/* Email or Employee ID */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Employee Email or Employee ID
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@company.com or EMP-1042"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] pl-10 pr-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                  />
                </div>
              </div>

              {/* Password with Show/Hide */}
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#6528F5] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] pl-10 pr-11 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:text-[#0F172A]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#475569]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#6528F5]"
                />
                Remember me for 30 days
              </label>

              {/* Purple Sign In Button */}
              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6528F5] px-4 text-sm font-semibold text-[#FFFFFF] shadow-sm transition-all hover:bg-[#551EE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6528F5] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              </button>
            </form>

            <div className="mt-5 rounded-xl border border-[#E6E0FF] bg-[#F5F3FF]/70 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A]">Demo Account</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#475569]">
                    <span className="font-mono">demo@precedent.dev</span> &middot;{' '}
                    <span className="font-mono">DemoUser123!</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier('demo@precedent.dev');
                    setPassword('DemoUser123!');
                    setErrorMsg(null);
                  }}
                  className="shrink-0 rounded-lg border border-[#DDD6FE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#6528F5] transition-colors hover:bg-[#EDE9FE]"
                >
                  Use Demo
                </button>
              </div>
            </div>

            <p className="mt-5 text-center text-xs text-[#475569]">
              New to Precedent?{' '}
              <Link href="/register" className="font-semibold text-[#6528F5] hover:underline">
                Create an account
              </Link>
            </p>
          </div>

          <div className="mt-8 border-t border-[#F1F5F9] pt-5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#0F172A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to public landing page</span>
            </Link>
          </div>
        </section>

        {/* Right Section: About the Project */}
        <aside className="relative flex flex-col justify-between overflow-hidden bg-[#F5F3FF] p-7 sm:p-11 lg:p-12">
          <div className="relative z-10">
            {/* Powered by Hindsight & HODN Sight */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span>Powered by Hindsight</span>
              <span aria-hidden="true" className="h-4 w-px bg-[#DDD6FE]" />
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#6528F5]/15 text-[#6528F5]">
                  <Eye className="h-3 w-3" />
                </span>
                HODN Sight
              </span>
            </div>

            <h2 className="mt-8 font-sans text-3xl font-bold leading-tight tracking-tight text-[#0F172A] sm:text-[2rem]">
              Collaborate with{' '}
              <span className="block text-[#6528F5]">HODN Sight</span>
            </h2>

            <p className="mt-4 max-w-sm text-sm leading-6 text-[#334155]">
              Precedent partners with HODN Sight to bring memory-backed intelligence to modern
              real-estate teams — manage properties, align stakeholders, and track every milestone
              with clarity.
            </p>

            {/* Three Highlighted Features */}
            <ul className="mt-7 space-y-3.5">
              {[
                { label: 'Manage Properties', icon: Building2 },
                { label: 'Collaborate Seamlessly', icon: Users },
                { label: 'Track Progress', icon: TrendingUp },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFFFFF] text-[#6528F5] shadow-xs">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-medium text-[#0F172A]">{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Subtle Modern Real-Estate / Building Illustration */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative mt-8 flex justify-end lg:mt-10"
          >
            <svg
              viewBox="0 0 320 170"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-36 w-full max-w-[300px] opacity-90 sm:h-40"
            >
              {/* Soft background building */}
              <rect x="24" y="54" width="76" height="116" rx="8" fill="#FFFFFF" fillOpacity="0.65" />
              <rect x="38" y="72" width="18" height="20" rx="3" fill="#6528F5" fillOpacity="0.14" />
              <rect x="66" y="72" width="18" height="20" rx="3" fill="#6528F5" fillOpacity="0.14" />
              <rect x="38" y="104" width="18" height="20" rx="3" fill="#6528F5" fillOpacity="0.14" />
              <rect x="66" y="104" width="18" height="20" rx="3" fill="#6528F5" fillOpacity="0.14" />

              {/* Main foreground modern glass tower */}
              <path
                d="M112 36L222 14V170H112V36Z"
                fill="#FFFFFF"
                stroke="#DDD6FE"
                strokeWidth="2"
              />
              <path
                d="M222 14L296 34V170H222V14Z"
                fill="#EDE9FE"
                stroke="#DDD6FE"
                strokeWidth="2"
              />

              {/* Glass window grid */}
              {[44, 72, 100, 128].map((y) => (
                <React.Fragment key={y}>
                  <rect x="128" y={y} width="24" height="18" rx="3" fill="#6528F5" fillOpacity="0.18" />
                  <rect x="160" y={y} width="24" height="18" rx="3" fill="#6528F5" fillOpacity="0.26" />
                  <rect x="192" y={y} width="18" height="18" rx="3" fill="#6528F5" fillOpacity="0.14" />
                  <rect x="236" y={y + 4} width="20" height="18" rx="3" fill="#6528F5" fillOpacity="0.22" />
                  <rect x="264" y={y + 8} width="18" height="18" rx="3" fill="#6528F5" fillOpacity="0.15" />
                </React.Fragment>
              ))}
            </svg>
          </div>
        </aside>
      </div>
    </main>
  );
}
