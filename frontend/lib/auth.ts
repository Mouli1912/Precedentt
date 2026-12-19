'use client';

export interface EmployeeProfile {
  id: number;
  employee_id: string;
  email: string;
  full_name: string;
  phone_number: string;
  department: string;
  designation: string;
  team: string;
  role: string;
  email_verified: boolean;
  account_status: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  expires_at: string;
  employee: EmployeeProfile;
}

export interface LoginPayload {
  identifier: string;
  password: string;
  remember_me: boolean;
}

export interface RegisterPayload {
  full_name: string;
  employee_id: string;
  official_email: string;
  phone_number: string;
  department: string;
  designation: string;
  team: string;
  password: string;
  confirm_password: string;
  invite_code: string;
  accept_terms?: boolean;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include uppercase, lowercase, and numeric characters.';
  }
  return null;
}

export function getPasswordStrengthScore(password: string): {
  score: number;
  label: string;
} {
  if (!password) return { score: 0, label: 'Enter a password' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;
  const labels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
  return { score, label: labels[score] || 'Weak' };
}

export interface RegisterResponse {
  message: string;
  requires_email_verification: boolean;
  employee_id: string;
  verification_token?: string | null;
}

// Always route through the same-origin Next.js /api proxy so both localhost and Dev Tunnels work seamlessly.
const AUTH_API_BASE = '/api/auth';

export function getAuthHeaders(): Record<string, string> {
  return {};
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string; error?: string };
    return data.detail || data.error || fallback;
  } catch {
    return fallback;
  }
}

export async function loginEmployee(payload: LoginPayload): Promise<AuthSessionResponse> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Unable to reach the authentication server. Ensure the FastAPI backend is running.');
  }
  if (!res.ok) {
    throw new Error(await parseError(res, 'Invalid employee credentials.'));
  }
  return (await res.json()) as AuthSessionResponse;
}

export async function registerEmployee(payload: RegisterPayload): Promise<RegisterResponse> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_API_BASE}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Unable to reach the authentication server. Ensure the FastAPI backend is running.');
  }
  if (!res.ok) {
    throw new Error(await parseError(res, 'Employee registration failed.'));
  }
  return (await res.json()) as RegisterResponse;
}

export async function verifyEmployeeEmail(token: string): Promise<{ message: string }> {
  const res = await fetch(`${AUTH_API_BASE}/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Email verification failed.'));
  }
  return (await res.json()) as { message: string };
}

export async function fetchCurrentEmployee(): Promise<EmployeeProfile | null> {
  try {
    const res = await fetch(`${AUTH_API_BASE}/me`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as EmployeeProfile;
  } catch {
    return null;
  }
}

export async function logoutEmployee(): Promise<void> {
  try {
    await fetch(`${AUTH_API_BASE}/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors during sign-out.
  }
}

export async function requestPasswordReset(
  identifier: string
): Promise<{ message: string; reset_token?: string }> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_API_BASE}/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    });
  } catch {
    throw new Error('Unable to reach the authentication server. Ensure the FastAPI backend is running.');
  }
  if (!res.ok) {
    throw new Error(await parseError(res, 'Password recovery request failed.'));
  }
  return (await res.json()) as { message: string; reset_token?: string };
}

export async function completePasswordReset(
  token: string,
  new_password: string,
  confirm_password: string
): Promise<{ message: string }> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_API_BASE}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, new_password, confirm_password }),
    });
  } catch {
    throw new Error('Unable to reach the authentication server. Ensure the FastAPI backend is running.');
  }
  if (!res.ok) {
    throw new Error(await parseError(res, 'Password reset failed.'));
  }
  return (await res.json()) as { message: string };
}
