'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  getPasswordStrengthScore,
  registerEmployee,
  validatePasswordStrength,
  verifyEmployeeEmail,
} from '@/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [designation, setDesignation] = useState('SRE Engineer');
  const [team, setTeam] = useState('Platform SRE');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [verifyToken, setVerifyToken] = useState('');

  const strength = useMemo(() => getPasswordStrengthScore(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!employeeId.trim()) {
      setErrorMsg('Please enter your Employee ID (e.g., EMP-1042).');
      return;
    }
    if (!officialEmail.trim() || !EMAIL_RE.test(officialEmail.trim())) {
      setErrorMsg('Please enter a valid official company email address.');
      return;
    }
    if (!department.trim() || !designation.trim() || !team.trim()) {
      setErrorMsg('Please complete your department, designation, and team.');
      return;
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      setErrorMsg(strengthError);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setErrorMsg('You must accept the Terms and Conditions to create an account.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerEmployee({
        full_name: fullName.trim(),
        employee_id: employeeId.trim(),
        official_email: officialEmail.trim(),
        phone_number: phoneNumber.trim(),
        department: department.trim(),
        designation: designation.trim(),
        team: team.trim(),
        password,
        confirm_password: confirmPassword,
        invite_code: inviteCode.trim(),
        accept_terms: acceptTerms,
      });
      if (res.requires_email_verification) {
        setNeedsVerify(true);
        setSuccessMsg(res.message);
        if (res.verification_token) setVerifyToken(res.verification_token);
      } else {
        setSuccessMsg(res.message || 'Account created successfully. Redirecting to sign in...');
        router.replace('/login?registered=1');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!verifyToken.trim()) {
      setErrorMsg('Please enter the verification token.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyEmployeeEmail(verifyToken.trim());
      router.replace('/login?registered=1');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F3FF] px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-[#6528F5]/5 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#6528F5]/8 blur-3xl"
      />

      <section className="relative z-10 w-full max-w-2xl rounded-3xl border border-[#E6E0FF] bg-[#FFFFFF] p-7 shadow-[0_24px_60px_-15px_rgba(101,40,245,0.14)] sm:p-10">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6528F5] text-[#FFFFFF] shadow-sm">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold leading-tight text-[#0F172A]">Precedent</p>
            <p className="text-xs text-[#475569]">Employee Onboarding</p>
          </div>
        </Link>

        <h1 className="mt-7 font-sans text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
          Create Employee Account
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Register using your administrator-approved Employee ID and official company email.
        </p>

        <div className="mt-5 flex gap-2.5 rounded-xl border border-[#E6E0FF] bg-[#F5F3FF] p-3.5 text-xs text-[#334155]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#6528F5]" />
          <span>
            Registration is restricted to authorized company employees in the employee directory or invited by an administrator.
          </span>
        </div>

        {successMsg && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {needsVerify ? (
          <form onSubmit={handleVerifyEmail} noValidate className="mt-6 space-y-4">
            <p className="text-sm text-[#334155]">
              Enter the verification token sent to your official email to activate your account.
            </p>
            <div>
              <label htmlFor="verify-token" className="block text-xs font-semibold text-[#0F172A]">
                Verification Token
              </label>
              <input
                id="verify-token"
                type="text"
                required
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 font-mono text-xs text-[#0F172A] outline-none transition-colors focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6528F5] px-4 text-sm font-semibold text-[#FFFFFF] shadow-sm transition-all hover:bg-[#551EE0] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Verifying...' : 'Verify Email & Continue to Sign In'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0F172A]">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maya Patel"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-emp-id" className="block text-xs font-semibold text-[#0F172A]">
                  Employee ID
                </label>
                <input
                  id="reg-emp-id"
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="EMP-1042"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#0F172A]">
                  Official Company Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  placeholder="maya@precedent.dev"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#0F172A]">
                  Phone Number <span className="font-normal text-[#64748B]">(optional)</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+1-555-0142"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-dept" className="block text-xs font-semibold text-[#0F172A]">
                  Department
                </label>
                <input
                  id="reg-dept"
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-desig" className="block text-xs font-semibold text-[#0F172A]">
                  Designation
                </label>
                <input
                  id="reg-desig"
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-team" className="block text-xs font-semibold text-[#0F172A]">
                  Team
                </label>
                <input
                  id="reg-team"
                  type="text"
                  required
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-invite" className="block text-xs font-semibold text-[#0F172A]">
                  Invitation Code <span className="font-normal text-[#64748B]">(if invited)</span>
                </label>
                <input
                  id="reg-invite"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Optional if pre-listed"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-[#0F172A]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] pl-3.5 pr-11 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] transition-colors hover:text-[#0F172A]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#0F172A]">
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] pl-3.5 pr-11 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#6528F5] focus:ring-2 focus:ring-[#6528F5]/15"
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
            </div>

            {password && (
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
                  Password strength: <span className="font-semibold text-[#0F172A]">{strength.label}</span> (8+ chars with uppercase, lowercase, and a number)
                </p>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#475569]">
              <input
                id="reg-terms"
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#6528F5]"
              />
              <span>
                I agree to the{' '}
                <span className="font-semibold text-[#0F172A]">Terms and Conditions</span> and{' '}
                <span className="font-semibold text-[#0F172A]">Employee Security Policy</span>.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#6528F5] px-4 text-sm font-semibold text-[#FFFFFF] shadow-sm transition-all hover:bg-[#551EE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6528F5] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[#F1F5F9] pt-5 text-xs text-[#475569] sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-[#475569] transition-colors hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
          <p>
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[#6528F5] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
