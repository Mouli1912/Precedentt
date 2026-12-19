'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrainCircuit, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { registerEmployee, verifyEmployeeEmail } from '@/lib/auth';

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
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [verifyToken, setVerifyToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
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
      });
      if (res.requires_email_verification) {
        setNeedsVerify(true);
        if (res.verification_token) setVerifyToken(res.verification_token);
      } else {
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#F5F3FF]/70 via-white to-[#F8FAFC] px-4 py-12">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-xl sm:p-10">
        <Link href="/" className="inline-flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Precedent</p>
            <p className="text-xs text-slate-500">Employee Onboarding</p>
          </div>
        </Link>

        <h1 className="mt-7 text-2xl font-semibold text-slate-900">Authorized Employee Registration</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Register using your administrator-approved Employee ID and official company email.
        </p>

        <div className="mt-5 flex gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <span>
            Registration is restricted to authorized company employees in the employee directory or invited by an administrator.
          </span>
        </div>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {needsVerify ? (
          <form onSubmit={handleVerifyEmail} className="mt-6 space-y-4">
            <p className="text-sm text-slate-700">
              Enter the verification token sent to your official email to activate your account.
            </p>
            <div>
              <label htmlFor="verify-token" className="block text-xs font-semibold text-slate-700">
                Verification Token
              </label>
              <input
                id="verify-token"
                type="text"
                required
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            <Button type="submit" size="md" isLoading={submitting} className="w-full">
              Verify Email &amp; Continue to Sign In
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maya Patel"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-emp-id" className="block text-xs font-semibold text-slate-700">
                  Employee ID <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="reg-emp-id"
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="EMP-1042 (auto-generated if blank)"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                  Official Company Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  placeholder="maya@precedent.dev"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                  Phone Number
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+1-555-0142"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-dept" className="block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <input
                  id="reg-dept"
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-desig" className="block text-xs font-semibold text-slate-700">
                  Designation
                </label>
                <input
                  id="reg-desig"
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-team" className="block text-xs font-semibold text-slate-700">
                  Team
                </label>
                <input
                  id="reg-team"
                  type="text"
                  required
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-invite" className="block text-xs font-semibold text-slate-700">
                  Invitation Code <span className="font-normal text-slate-400">(if invited)</span>
                </label>
                <input
                  id="reg-invite"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Optional if pre-listed"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                  Password (min 8 chars)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
                  Confirm Password
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            </div>

            <Button
              type="submit"
              size="md"
              isLoading={submitting}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
              leftIcon={<UserPlus className="h-4 w-4 text-white" />}
            >
              Create Employee Account
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
