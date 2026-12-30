"""Enterprise employee authentication, registration, sessions, and password recovery."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import logging
import re
import secrets
import smtplib
import sqlite3
from typing import Any, Dict, Optional
from urllib.parse import quote

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
import httpx
from pydantic import BaseModel, Field

from app.config import get_settings
from app.core.security import (
    generate_token,
    hash_password,
    hash_token,
    rate_limiter,
    validate_password_strength,
    verify_password,
)
from app.db.models import AuthenticatedUser
from app.db.session import (
    get_db_session,
    get_supabase_auth,
    get_supabase_client,
    is_supabase_configured,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/auth", tags=["auth"])

SESSION_COOKIE_NAME = "precedent_session"
_EMPLOYEE_ID_RE = re.compile(r"^EMP-[A-Z0-9]{3,16}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class EmployeeProfileOut(BaseModel):
    """Permitted authenticated employee profile."""

    id: int
    employee_id: str
    email: str
    full_name: str
    phone_number: str
    department: str
    designation: str
    team: str
    role: str
    email_verified: bool
    account_status: str


class RegisterRequest(BaseModel):
    """Employee registration payload."""

    full_name: str = Field(..., min_length=2, max_length=120)
    employee_id: str = Field(default="", max_length=32)
    official_email: str = Field(..., min_length=5, max_length=255)
    phone_number: str = Field(default="", max_length=32)
    department: str = Field(default="Engineering", min_length=1, max_length=80)
    designation: str = Field(default="Employee", min_length=1, max_length=80)
    team: str = Field(default="Core", min_length=1, max_length=80)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    invite_code: str = Field(default="", max_length=128)
    accept_terms: bool = Field(default=True)


class RegisterResponse(BaseModel):
    """Registration result."""

    message: str
    requires_email_verification: bool
    employee_id: str
    verification_token: Optional[str] = None


class VerifyEmailRequest(BaseModel):
    """Email verification payload."""

    token: str = Field(..., min_length=16, max_length=256)


class LoginRequest(BaseModel):
    """Employee sign-in payload accepting official email or employee ID."""

    identifier: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class AuthSessionResponse(BaseModel):
    """Authenticated session response (cookie-backed; never returns secrets)."""

    authenticated: bool = True
    expires_at: str
    employee: EmployeeProfileOut


class ForgotPasswordRequest(BaseModel):
    """Password recovery request."""

    identifier: str = Field(..., min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    """Password reset completion payload."""

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    """Authenticated password change payload."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


def log_auth_audit(
    db: sqlite3.Connection,
    event_type: str,
    user_id: Optional[int] = None,
    employee_id: Optional[str] = None,
    ip_address: str = "",
    detail: str = "",
) -> None:
    """Persist an authentication/security audit log entry."""
    db.execute(
        """
        INSERT INTO auth_audit_logs (user_id, employee_id, event_type, ip_address, detail, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (user_id, employee_id, event_type, ip_address, detail, datetime.now(timezone.utc).isoformat()),
    )
    db.commit()


def _client_ip(request: Optional[Request]) -> str:
    if not request:
        return ""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else ""


def _set_session_cookie(response: Response, raw_token: str, remember_me: bool) -> None:
    settings = get_settings()
    max_age = 30 * 24 * 3600 if remember_me else 8 * 3600
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=settings.auth_cookie_secure,
        max_age=max_age,
        path="/",
    )


def _to_profile_out(user: AuthenticatedUser) -> EmployeeProfileOut:
    return EmployeeProfileOut(
        id=user.user_id,
        employee_id=user.employee_id,
        email=user.email,
        full_name=user.full_name,
        phone_number=user.phone_number,
        department=user.department,
        designation=user.designation,
        team=user.team,
        role=user.role_name,
        email_verified=user.email_verified,
        account_status=user.account_status,
    )


def _supabase_user_to_auth_user(sb_user: Dict[str, Any], access_token: str) -> Optional[AuthenticatedUser]:
    """Resolve an AuthenticatedUser from Supabase Auth user + RLS-scoped employees table."""
    auth_uid = str(sb_user.get("id", ""))
    email = str(sb_user.get("email", "")).lower()
    meta = sb_user.get("user_metadata") or {}

    emp_row: Optional[Dict[str, Any]] = None
    sb_rls = get_supabase_client(user_token=access_token)
    if sb_rls and auth_uid:
        try:
            rows = sb_rls.select("employees", {"select": "*", "auth_user_id": f"eq.{auth_uid}", "limit": "1"})
            if rows:
                emp_row = rows[0]
        except Exception:
            emp_row = None

    emp_status = str((emp_row or {}).get("employment_status", "active"))
    if emp_status != "active":
        return None

    return AuthenticatedUser(
        user_id=int((emp_row or {}).get("id") or 1),
        employee_pk=int((emp_row or {}).get("id") or 1),
        employee_id=str((emp_row or {}).get("employee_id") or meta.get("employee_id") or "EMP-0000"),
        email=str((emp_row or {}).get("official_email") or email),
        full_name=str((emp_row or {}).get("full_name") or meta.get("full_name") or email.split("@")[0]),
        phone_number=str((emp_row or {}).get("phone_number") or meta.get("phone_number") or ""),
        department=str((emp_row or {}).get("department") or meta.get("department") or "Engineering"),
        designation=str((emp_row or {}).get("designation") or meta.get("designation") or "Employee"),
        team=str((emp_row or {}).get("team") or meta.get("team") or "Core"),
        employment_status=emp_status,
        account_status="active",
        email_verified=bool(sb_user.get("email_confirmed_at") or sb_user.get("confirmed_at") or True),
        role_id=4,
        role_name=str(meta.get("role") or "Employee"),
        permissions='["incidents:all","decisions:all","profile:self"]',
    )


def _load_user_by_session_token(db: sqlite3.Connection, raw_token: str) -> Optional[AuthenticatedUser]:
    if is_supabase_configured():
        sb_auth = get_supabase_auth()
        if not sb_auth:
            return None
        try:
            sb_user = sb_auth.get_user(raw_token)
        except Exception:
            return None
        if not sb_user:
            return None
        return _supabase_user_to_auth_user(sb_user, raw_token)

    token_digest = hash_token(raw_token)
    row = db.execute(
        """
        SELECT
            s.expires_at AS session_expires_at,
            u.id AS user_id,
            u.employee_pk,
            u.employee_id,
            u.email,
            u.email_verified,
            u.account_status,
            u.role_id,
            e.full_name,
            e.phone_number,
            e.department,
            e.designation,
            e.team,
            e.employment_status,
            r.role_name,
            r.permissions
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        JOIN employees e ON e.id = u.employee_pk
        JOIN roles r ON r.id = u.role_id
        WHERE s.session_token_hash = ?
        """,
        (token_digest,),
    ).fetchone()
    if not row:
        return None
    expires_at = datetime.fromisoformat(str(row["session_expires_at"]))
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        db.execute("DELETE FROM sessions WHERE session_token_hash = ?", (token_digest,))
        db.commit()
        return None
    if str(row["account_status"]) != "active" or str(row["employment_status"]) != "active":
        return None
    if not bool(row["email_verified"]):
        return None
    return AuthenticatedUser(
        user_id=int(row["user_id"]),
        employee_pk=int(row["employee_pk"]),
        employee_id=str(row["employee_id"]),
        email=str(row["email"]),
        full_name=str(row["full_name"]),
        phone_number=str(row["phone_number"]),
        department=str(row["department"]),
        designation=str(row["designation"]),
        team=str(row["team"]),
        employment_status=str(row["employment_status"]),
        account_status=str(row["account_status"]),
        email_verified=bool(row["email_verified"]),
        role_id=int(row["role_id"]),
        role_name=str(row["role_name"]),
        permissions=str(row["permissions"]),
    )


def get_current_employee(
    authorization: Optional[str] = Header(default=None),
    precedent_session: Optional[str] = Cookie(default=None),
    db: sqlite3.Connection = Depends(get_db_session),
) -> Optional[AuthenticatedUser]:
    """Resolve the current authenticated employee from session cookie or Bearer header."""
    raw_token: Optional[str] = None
    if precedent_session:
        raw_token = precedent_session.strip()
    elif authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()
    if not raw_token:
        return None
    return _load_user_by_session_token(db, raw_token)


def require_authenticated_employee(
    user: Optional[AuthenticatedUser] = Depends(get_current_employee),
) -> Optional[AuthenticatedUser]:
    """Enforce employee authentication on protected backend routes when enabled."""
    if not get_settings().auth_enforce_api:
        return user
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Employee authentication required.",
        )
    return user


def require_roles(*allowed_roles: str):
    """FastAPI dependency enforcing RBAC role membership."""

    def _checker(user: Optional[AuthenticatedUser] = Depends(require_authenticated_employee)) -> AuthenticatedUser:
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Employee authentication required.",
            )
        if user.role_name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this operation.",
            )
        return user

    return _checker


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register_employee(
    payload: RegisterRequest,
    request: Request,
    db: sqlite3.Connection = Depends(get_db_session),
) -> RegisterResponse:
    """Register an authorized employee validated against the employee directory or invitation."""
    ip = _client_ip(request)
    rate_limiter.check_rate_limit(f"register:{ip}", max_attempts=10, window_seconds=300)

    settings = get_settings()
    normalized_email = payload.official_email.strip().lower()
    raw_emp_id = payload.employee_id.strip().upper()
    normalized_emp_id = raw_emp_id or f"EMP-{secrets.token_hex(3).upper()}"

    if not payload.accept_terms:
        raise HTTPException(status_code=400, detail="You must accept the Terms and Conditions to create an account.")
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    validate_password_strength(payload.password)
    if not _EMAIL_RE.match(normalized_email):
        raise HTTPException(status_code=400, detail="Enter a valid official company email address.")
    if not _EMPLOYEE_ID_RE.match(normalized_emp_id):
        raise HTTPException(
            status_code=400,
            detail="Employee ID must follow the format EMP-XXXX (e.g., EMP-1042).",
        )

    department = payload.department.strip() or "Engineering"
    designation = payload.designation.strip() or "Employee"
    team = payload.team.strip() or "Core"

    if is_supabase_configured():
        sb_auth = get_supabase_auth()
        sb_admin = get_supabase_client(use_service_role=True)
        if not sb_auth:
            raise HTTPException(status_code=500, detail="Supabase Auth is not configured.")

        if sb_admin:
            existing = sb_admin.select(
                "employees",
                {
                    "select": "id",
                    "or": f"(employee_id.eq.{normalized_emp_id},official_email.ilike.{normalized_email})",
                    "limit": "1",
                },
            )
            if existing:
                raise HTTPException(status_code=409, detail="An account for this employee already exists.")

        require_verify = settings.auth_require_email_verification
        meta = {
            "full_name": payload.full_name.strip(),
            "employee_id": normalized_emp_id,
            "phone_number": payload.phone_number.strip(),
            "department": department,
            "designation": designation,
            "team": team,
            "role": "Employee",
        }
        try:
            sb_user = sb_auth.sign_up(
                email=normalized_email,
                password=payload.password,
                metadata=meta,
                auto_confirm=not require_verify,
            )
        except httpx.HTTPStatusError as exc:
            detail_msg = "Registration failed."
            try:
                err_body = exc.response.json()
                detail_msg = err_body.get("msg") or err_body.get("error_description") or err_body.get("message") or detail_msg
            except Exception:
                pass
            if exc.response.status_code in (409, 422) or "already" in detail_msg.lower():
                raise HTTPException(status_code=409, detail="An account for this employee already exists.")
            raise HTTPException(status_code=400, detail=detail_msg)

        auth_uid = str(sb_user.get("id", ""))
        if sb_admin and auth_uid:
            now_iso = datetime.now(timezone.utc).isoformat()
            try:
                sb_admin.insert(
                    "employees",
                    {
                        "auth_user_id": auth_uid,
                        "employee_id": normalized_emp_id,
                        "full_name": payload.full_name.strip(),
                        "official_email": normalized_email,
                        "phone_number": payload.phone_number.strip(),
                        "department": department,
                        "designation": designation,
                        "team": team,
                        "employment_status": "active",
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    },
                )
            except Exception:
                pass

        return RegisterResponse(
            message=(
                "Account created. Please verify your official email before signing in."
                if require_verify
                else "Employee account created successfully. You can now sign in."
            ),
            requires_email_verification=require_verify,
            employee_id=normalized_emp_id,
            verification_token=None,
        )

    # Check existing user account first to prevent duplicate registration
    existing_user = db.execute(
        "SELECT id FROM users WHERE employee_id = ? OR email = ?",
        (normalized_emp_id, normalized_email),
    ).fetchone()
    if existing_user:
        log_auth_audit(db, "register_duplicate", employee_id=normalized_emp_id, ip_address=ip)
        raise HTTPException(
            status_code=409,
            detail="An account for this employee already exists.",
        )

    # Validate against administrator-managed employee directory OR active invitation
    emp_row = db.execute(
        "SELECT * FROM employees WHERE employee_id = ? AND LOWER(official_email) = ?",
        (normalized_emp_id, normalized_email),
    ).fetchone()

    invite_row = None
    if not emp_row:
        invite_row = db.execute(
            """
            SELECT * FROM employee_invitations
            WHERE employee_id = ? AND LOWER(official_email) = ? AND used = 0
            """,
            (normalized_emp_id, normalized_email),
        ).fetchone()
        if invite_row:
            inv_exp = datetime.fromisoformat(str(invite_row["expires_at"]))
            if inv_exp.tzinfo is None:
                inv_exp = inv_exp.replace(tzinfo=timezone.utc)
            if inv_exp < datetime.now(timezone.utc):
                invite_row = None
            elif not payload.invite_code or hash_token(payload.invite_code.strip()) != str(invite_row["invite_code_hash"]):
                invite_row = None

    if not emp_row and not invite_row and not settings.auth_allow_self_registration:
        log_auth_audit(db, "register_unauthorized", employee_id=normalized_emp_id, ip_address=ip)
        raise HTTPException(
            status_code=403,
            detail="Registration is restricted to authorized company employees.",
        )

    if emp_row and str(emp_row["employment_status"]) != "active":
        log_auth_audit(db, "register_inactive_employee", employee_id=normalized_emp_id, ip_address=ip)
        raise HTTPException(
            status_code=403,
            detail="Registration is restricted to active company employees.",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    if not emp_row:
        cursor = db.execute(
            """
            INSERT INTO employees (
                employee_id, full_name, official_email, phone_number,
                department, designation, team, employment_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
            """,
            (
                normalized_emp_id,
                payload.full_name.strip(),
                normalized_email,
                payload.phone_number.strip(),
                department,
                designation,
                team,
                now_iso,
                now_iso,
            ),
        )
        employee_pk = int(cursor.lastrowid)
        if invite_row:
            role_id = int(invite_row["role_id"])
            db.execute("UPDATE employee_invitations SET used = 1 WHERE id = ?", (int(invite_row["id"]),))
        else:
            role_row = db.execute("SELECT id FROM roles WHERE role_name = 'Employee'").fetchone()
            role_id = int(role_row["id"])
    else:
        employee_pk = int(emp_row["id"])
        # Always assign least-privilege Employee role on self-registration
        role_row = db.execute("SELECT id FROM roles WHERE role_name = 'Employee'").fetchone()
        role_id = int(role_row["id"])
        db.execute(
            """
            UPDATE employees
            SET full_name = ?, phone_number = ?, department = ?, designation = ?, team = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                payload.full_name.strip(),
                payload.phone_number.strip(),
                payload.department.strip(),
                payload.designation.strip(),
                payload.team.strip(),
                now_iso,
                employee_pk,
            ),
        )

    require_verify = settings.auth_require_email_verification
    user_cursor = db.execute(
        """
        INSERT INTO users (
            employee_pk, employee_id, email, password_hash, role_id,
            email_verified, account_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            employee_pk,
            normalized_emp_id,
            normalized_email,
            hash_password(payload.password),
            role_id,
            0 if require_verify else 1,
            "pending" if require_verify else "active",
            now_iso,
            now_iso,
        ),
    )
    user_id = int(user_cursor.lastrowid)

    raw_verify_token: Optional[str] = None
    if require_verify:
        raw_verify_token = generate_token()
        db.execute(
            """
            INSERT INTO email_verification_tokens (user_id, token_hash, expires_at, used, created_at)
            VALUES (?, ?, ?, 0, ?)
            """,
            (
                user_id,
                hash_token(raw_verify_token),
                (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat(),
                now_iso,
            ),
        )

    db.commit()
    log_auth_audit(db, "register_success", user_id=user_id, employee_id=normalized_emp_id, ip_address=ip)

    return RegisterResponse(
        message=(
            "Account created. Please verify your official email before signing in."
            if require_verify
            else "Employee account created successfully. You can now sign in."
        ),
        requires_email_verification=require_verify,
        employee_id=normalized_emp_id,
        verification_token=raw_verify_token if settings.auth_dev_expose_reset_token else None,
    )


@router.post("/verify-email")
def verify_email(
    payload: VerifyEmailRequest,
    db: sqlite3.Connection = Depends(get_db_session),
) -> dict[str, str]:
    """Verify employee email ownership and activate account."""
    token_digest = hash_token(payload.token.strip())
    record = db.execute(
        "SELECT * FROM email_verification_tokens WHERE token_hash = ? AND used = 0",
        (token_digest,),
    ).fetchone()
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token.")
    expires_at = datetime.fromisoformat(str(record["expires_at"]))
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired verification token.")

    now_iso = datetime.now(timezone.utc).isoformat()
    db.execute(
        "UPDATE users SET email_verified = 1, account_status = 'active', updated_at = ? WHERE id = ?",
        (now_iso, int(record["user_id"])),
    )
    db.execute("UPDATE email_verification_tokens SET used = 1 WHERE id = ?", (int(record["id"]),))
    db.commit()
    log_auth_audit(db, "email_verified", user_id=int(record["user_id"]))
    return {"message": "Email verified successfully. You can now sign in."}


@router.post("/login", response_model=AuthSessionResponse)
def login_employee(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: sqlite3.Connection = Depends(get_db_session),
) -> AuthSessionResponse:
    """Authenticate an employee by official email or employee ID and create a server-side session."""
    ip = _client_ip(request)
    identifier = payload.identifier.strip()
    rate_key = f"login:{identifier.lower()}"
    rate_limiter.check_rate_limit(rate_key, max_attempts=20, window_seconds=300)

    if is_supabase_configured():
        sb_auth = get_supabase_auth()
        if not sb_auth:
            raise HTTPException(status_code=500, detail="Supabase Auth is not configured.")

        login_email = identifier.lower()
        if "@" not in login_email:
            sb_admin = get_supabase_client(use_service_role=True)
            if sb_admin:
                emp_rows = sb_admin.select(
                    "employees",
                    {"select": "official_email", "employee_id": f"eq.{identifier.upper()}", "limit": "1"},
                )
                if emp_rows:
                    login_email = str(emp_rows[0]["official_email"]).lower()

        try:
            token_data = sb_auth.sign_in_with_password(login_email, payload.password)
        except httpx.HTTPStatusError as exc:
            rate_limiter.record_failure(identifier.lower())
            detail_msg = "Invalid employee credentials."
            try:
                err_body = exc.response.json()
                raw_err = str(err_body.get("error_description") or err_body.get("msg") or "")
                if "confirm" in raw_err.lower():
                    detail_msg = "Please verify your official email before signing in."
            except Exception:
                pass
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail_msg)

        access_token = str(token_data.get("access_token", ""))
        sb_user = token_data.get("user") or {}
        if not access_token or not sb_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid employee credentials.")

        user = _supabase_user_to_auth_user(sb_user, access_token)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is suspended or inactive. Contact your administrator.",
            )

        rate_limiter.clear_failures(identifier.lower())
        expires_in = int(token_data.get("expires_in") or 3600)
        expires_at = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
        _set_session_cookie(response, access_token, payload.remember_me)
        return AuthSessionResponse(expires_at=expires_at, employee=_to_profile_out(user))

    row = db.execute(
        """
        SELECT
            u.id AS user_id,
            u.employee_pk,
            u.employee_id,
            u.email,
            u.password_hash,
            u.email_verified,
            u.account_status,
            u.role_id,
            e.full_name,
            e.phone_number,
            e.department,
            e.designation,
            e.team,
            e.employment_status,
            r.role_name,
            r.permissions
        FROM users u
        JOIN employees e ON e.id = u.employee_pk
        JOIN roles r ON r.id = u.role_id
        WHERE LOWER(u.email) = ? OR UPPER(u.employee_id) = ?
        """,
        (identifier.lower(), identifier.upper()),
    ).fetchone()

    if not row or not verify_password(payload.password, str(row["password_hash"])):
        rate_limiter.record_failure(identifier.lower())
        log_auth_audit(
            db,
            "login_failed",
            user_id=int(row["user_id"]) if row else None,
            employee_id=str(row["employee_id"]) if row else None,
            ip_address=ip,
            detail="invalid_credentials",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid employee credentials.",
        )

    if str(row["employment_status"]) != "active" or str(row["account_status"]) != "active":
        log_auth_audit(
            db,
            "login_blocked_status",
            user_id=int(row["user_id"]),
            employee_id=str(row["employee_id"]),
            ip_address=ip,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended or inactive. Contact your administrator.",
        )

    if not bool(row["email_verified"]):
        log_auth_audit(
            db,
            "login_unverified_email",
            user_id=int(row["user_id"]),
            employee_id=str(row["employee_id"]),
            ip_address=ip,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your official email before signing in.",
        )

    rate_limiter.clear_failures(identifier.lower())

    raw_session_token = generate_token()
    ttl = timedelta(days=30) if payload.remember_me else timedelta(hours=8)
    now = datetime.now(timezone.utc)
    expires_at = now + ttl
    db.execute(
        """
        INSERT INTO sessions (user_id, session_token_hash, expires_at, created_at)
        VALUES (?, ?, ?, ?)
        """,
        (int(row["user_id"]), hash_token(raw_session_token), expires_at.isoformat(), now.isoformat()),
    )
    db.commit()

    _set_session_cookie(response, raw_session_token, payload.remember_me)
    response.headers["Cache-Control"] = "no-store"
    log_auth_audit(
        db,
        "login_success",
        user_id=int(row["user_id"]),
        employee_id=str(row["employee_id"]),
        ip_address=ip,
    )

    user = AuthenticatedUser(
        user_id=int(row["user_id"]),
        employee_pk=int(row["employee_pk"]),
        employee_id=str(row["employee_id"]),
        email=str(row["email"]),
        full_name=str(row["full_name"]),
        phone_number=str(row["phone_number"]),
        department=str(row["department"]),
        designation=str(row["designation"]),
        team=str(row["team"]),
        employment_status=str(row["employment_status"]),
        account_status=str(row["account_status"]),
        email_verified=bool(row["email_verified"]),
        role_id=int(row["role_id"]),
        role_name=str(row["role_name"]),
        permissions=str(row["permissions"]),
    )
    return AuthSessionResponse(expires_at=expires_at.isoformat(), employee=_to_profile_out(user))


@router.get("/me", response_model=EmployeeProfileOut)
def get_me(
    response: Response,
    user: Optional[AuthenticatedUser] = Depends(get_current_employee),
) -> EmployeeProfileOut:
    """Return the currently authenticated employee profile."""
    response.headers["Cache-Control"] = "no-store"
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated.")
    return _to_profile_out(user)


@router.post("/logout")
def logout_employee(
    request: Request,
    response: Response,
    authorization: Optional[str] = Header(default=None),
    precedent_session: Optional[str] = Cookie(default=None),
    db: sqlite3.Connection = Depends(get_db_session),
) -> dict[str, bool]:
    """Invalidate the server-side session and clear the session cookie."""
    raw_token = precedent_session.strip() if precedent_session else None
    if not raw_token and authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()

    if raw_token:
        if is_supabase_configured():
            sb_auth = get_supabase_auth()
            if sb_auth:
                try:
                    sb_auth.sign_out(raw_token)
                except Exception:
                    pass
            response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
            return {"success": True}

        token_digest = hash_token(raw_token)
        row = db.execute(
            "SELECT user_id FROM sessions WHERE session_token_hash = ?",
            (token_digest,),
        ).fetchone()
        db.execute("DELETE FROM sessions WHERE session_token_hash = ?", (token_digest,))
        db.commit()
        if row:
            log_auth_audit(
                db,
                "logout",
                user_id=int(row["user_id"]),
                ip_address=_client_ip(request),
            )

    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    response.headers["Cache-Control"] = "no-store"
    return {"success": True}


def _send_password_reset_email(recipient_email: str, reset_url: str) -> None:
    """Send a password reset email via configured SMTP server, or log in dev mode."""
    settings = get_settings()
    if not settings.smtp_host:
        logger.info("Password reset link generated for %s: %s", recipient_email, reset_url)
        return

    msg = EmailMessage()
    msg["Subject"] = "Precedent — Password Reset Request"
    msg["From"] = settings.smtp_from
    msg["To"] = recipient_email
    msg.set_content(
        "You requested a password reset for your Precedent account.\n\n"
        f"Reset your password using the link below (expires in 30 minutes):\n{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
    except Exception:
        logger.exception("Failed to deliver password reset email to %s", recipient_email)


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: sqlite3.Connection = Depends(get_db_session),
) -> dict[str, str]:
    """Initiate password recovery with a generic response to prevent account enumeration."""
    ip = _client_ip(request)
    rate_limiter.check_rate_limit(f"forgot:{ip}", max_attempts=10, window_seconds=300)

    identifier = payload.identifier.strip()
    row = db.execute(
        """
        SELECT u.id AS user_id, u.employee_id, u.email, u.account_status, e.employment_status
        FROM users u
        JOIN employees e ON e.id = u.employee_pk
        WHERE LOWER(u.email) = ? OR UPPER(u.employee_id) = ?
        """,
        (identifier.lower(), identifier.upper()),
    ).fetchone()

    result: dict[str, str] = {
        "message": "If an active employee account matches that email or ID, password reset instructions have been issued."
    }

    if row and str(row["account_status"]) == "active" and str(row["employment_status"]) == "active":
        raw_token = generate_token()
        now = datetime.now(timezone.utc)
        expires_at = (now + timedelta(minutes=30)).isoformat()
        db.execute(
            """
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used, created_at)
            VALUES (?, ?, ?, 0, ?)
            """,
            (int(row["user_id"]), hash_token(raw_token), expires_at, now.isoformat()),
        )
        db.commit()
        settings = get_settings()
        reset_url = f"{settings.app_base_url.rstrip('/')}/reset-password?token={quote(raw_token)}"
        _send_password_reset_email(str(row["email"]), reset_url)
        log_auth_audit(
            db,
            "forgot_password_requested",
            user_id=int(row["user_id"]),
            employee_id=str(row["employee_id"]),
            ip_address=ip,
        )
        if settings.auth_dev_expose_reset_token:
            result["reset_token"] = raw_token

    return result


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: sqlite3.Connection = Depends(get_db_session),
) -> dict[str, str]:
    """Complete password reset using a valid single-use reset token and invalidate sessions."""
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    validate_password_strength(payload.new_password)

    token_digest = hash_token(payload.token.strip())
    record = db.execute(
        "SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used = 0",
        (token_digest,),
    ).fetchone()
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")

    expires_at = datetime.fromisoformat(str(record["expires_at"]))
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")

    user_id = int(record["user_id"])
    now_iso = datetime.now(timezone.utc).isoformat()
    db.execute(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
        (hash_password(payload.new_password), now_iso, user_id),
    )
    db.execute("UPDATE password_reset_tokens SET used = 1 WHERE id = ?", (int(record["id"]),))
    db.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    db.commit()
    log_auth_audit(db, "password_reset_completed", user_id=user_id, ip_address=_client_ip(request))
    return {"message": "Password updated successfully. You can now sign in."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    user: AuthenticatedUser = Depends(require_authenticated_employee),
    db: sqlite3.Connection = Depends(get_db_session),
) -> dict[str, str]:
    """Allow an authenticated employee to change their password."""
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="New passwords do not match.")
    validate_password_strength(payload.new_password)

    row = db.execute("SELECT password_hash FROM users WHERE id = ?", (user.user_id,)).fetchone()
    if not row or not verify_password(payload.current_password, str(row["password_hash"])):
        raise HTTPException(status_code=401, detail="Current password is incorrect.")

    now_iso = datetime.now(timezone.utc).isoformat()
    db.execute(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
        (hash_password(payload.new_password), now_iso, user.user_id),
    )
    db.commit()
    log_auth_audit(
        db,
        "password_changed",
        user_id=user.user_id,
        employee_id=user.employee_id,
        ip_address=_client_ip(request),
    )
    return {"message": "Password changed successfully."}
