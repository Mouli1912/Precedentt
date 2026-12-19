"""Comprehensive tests for Precedent FastAPI enterprise authentication and recovery."""

from datetime import datetime, timedelta, timezone
import sqlite3
from typing import Any

from fastapi.testclient import TestClient

from app.config import get_settings
from app.core.security import hash_password, hash_token, rate_limiter
from app.db import session as db_session
from app.main import app


def _setup_test_client(tmp_path: Any, monkeypatch: Any, **env_overrides: str) -> TestClient:
    db_file = tmp_path / "test_enterprise_auth.db"
    monkeypatch.setenv("AUTH_DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("AUTH_SECRET_KEY", "test-secret-key-for-pytest")
    monkeypatch.setenv("AUTH_ENFORCE_API", "true")
    monkeypatch.setenv("AUTH_REQUIRE_EMAIL_VERIFICATION", "false")
    monkeypatch.setenv("AUTH_DEV_EXPOSE_RESET_TOKEN", "true")
    monkeypatch.setenv("AUTH_ALLOW_SELF_REGISTRATION", "false")
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")
    for key, val in env_overrides.items():
        monkeypatch.setenv(key, val)
    get_settings.cache_clear()
    rate_limiter.reset()
    db_session.init_db()
    return TestClient(app)


def _seed_directory_employee(emp_id: str = "EMP-1042", email: str = "maya@precedent.dev", status: str = "active") -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(db_session._resolve_sqlite_path()) as conn:
        conn.execute(
            """
            INSERT INTO employees (
                employee_id, full_name, official_email, phone_number,
                department, designation, team, employment_status, created_at, updated_at
            ) VALUES (?, ?, ?, '+1-555-0142', 'Engineering', 'Senior SRE', 'Platform', ?, ?, ?)
            """,
            (emp_id, "Maya Patel", email, status, now_iso, now_iso),
        )
        conn.commit()


def test_health_and_unauthenticated_protection(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_test_client(tmp_path, monkeypatch)
    assert client.get("/health").status_code == 200
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/employees/me").status_code == 401
    assert client.get("/decisions").status_code == 401


def test_restricted_employee_registration_and_duplicate_checks(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_test_client(tmp_path, monkeypatch)
    _seed_directory_employee("EMP-1042", "maya@precedent.dev")

    # Unauthorized employee rejected
    unauth = client.post(
        "/api/auth/register",
        json={
            "full_name": "Outsider",
            "employee_id": "EMP-9999",
            "official_email": "outsider@gmail.com",
            "phone_number": "",
            "department": "Engineering",
            "designation": "Engineer",
            "team": "Core",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
    )
    assert unauth.status_code == 403

    # Authorized employee succeeds
    ok = client.post(
        "/api/auth/register",
        json={
            "full_name": "Maya Patel",
            "employee_id": "EMP-1042",
            "official_email": "maya@precedent.dev",
            "phone_number": "+1-555-0142",
            "department": "Engineering",
            "designation": "Senior SRE",
            "team": "Platform",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
    )
    assert ok.status_code == 201

    # Duplicate registration rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Maya Patel",
            "employee_id": "EMP-1042",
            "official_email": "maya@precedent.dev",
            "phone_number": "+1-555-0142",
            "department": "Engineering",
            "designation": "Senior SRE",
            "team": "Platform",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
    )
    assert dup.status_code == 409


def test_login_session_logout_and_suspended_rejection(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_test_client(tmp_path, monkeypatch)
    _seed_directory_employee("EMP-1042", "maya@precedent.dev")

    client.post(
        "/api/auth/register",
        json={
            "full_name": "Maya Patel",
            "employee_id": "EMP-1042",
            "official_email": "maya@precedent.dev",
            "phone_number": "+1-555-0142",
            "department": "Engineering",
            "designation": "Senior SRE",
            "team": "Platform",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
    )

    # Wrong password rejected
    bad_pw = client.post(
        "/api/auth/login",
        json={"identifier": "maya@precedent.dev", "password": "WrongPassword!", "remember_me": False},
    )
    assert bad_pw.status_code == 401

    # Valid login by Employee ID
    login = client.post(
        "/api/auth/login",
        json={"identifier": "EMP-1042", "password": "StrongPassword123!", "remember_me": True},
    )
    assert login.status_code == 200
    assert login.json()["employee"]["employee_id"] == "EMP-1042"
    assert "password_hash" not in login.json()["employee"]

    # Session persists via cookie
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "maya@precedent.dev"

    # Logout invalidates session
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").status_code == 401

    # Suspended employee rejected
    with sqlite3.connect(db_session._resolve_sqlite_path()) as conn:
        conn.execute("UPDATE employees SET employment_status = 'suspended' WHERE employee_id = 'EMP-1042'")
        conn.commit()

    suspended_login = client.post(
        "/api/auth/login",
        json={"identifier": "maya@precedent.dev", "password": "StrongPassword123!"},
    )
    assert suspended_login.status_code == 403


def test_forgot_reset_password_and_token_reuse_rejection(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_test_client(tmp_path, monkeypatch)
    _seed_directory_employee("EMP-1042", "maya@precedent.dev")

    client.post(
        "/api/auth/register",
        json={
            "full_name": "Maya Patel",
            "employee_id": "EMP-1042",
            "official_email": "maya@precedent.dev",
            "phone_number": "+1-555-0142",
            "department": "Engineering",
            "designation": "Senior SRE",
            "team": "Platform",
            "password": "InitialPassword123!",
            "confirm_password": "InitialPassword123!",
        },
    )

    forgot = client.post("/api/auth/forgot-password", json={"identifier": "maya@precedent.dev"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]

    reset = client.post(
        "/api/auth/reset-password",
        json={
            "token": reset_token,
            "new_password": "NewPassword456!",
            "confirm_password": "NewPassword456!",
        },
    )
    assert reset.status_code == 200

    # Token reuse rejected
    reuse = client.post(
        "/api/auth/reset-password",
        json={
            "token": reset_token,
            "new_password": "AnotherPassword789!",
            "confirm_password": "AnotherPassword789!",
        },
    )
    assert reuse.status_code == 400

    # Expired token rejected
    expired_raw = "expired_token_value_1234567890"
    with sqlite3.connect(db_session._resolve_sqlite_path()) as conn:
        user_id = conn.execute("SELECT id FROM users WHERE employee_id = 'EMP-1042'").fetchone()[0]
        conn.execute(
            """
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used, created_at)
            VALUES (?, ?, ?, 0, ?)
            """,
            (
                user_id,
                hash_token(expired_raw),
                (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat(),
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()

    expired_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": expired_raw,
            "new_password": "AnotherPassword789!",
            "confirm_password": "AnotherPassword789!",
        },
    )
    assert expired_res.status_code == 400

    # New password works
    new_login = client.post(
        "/api/auth/login",
        json={"identifier": "maya@precedent.dev", "password": "NewPassword456!"},
    )
    assert new_login.status_code == 200


def test_registration_validation_and_remember_me_cookie(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_test_client(tmp_path, monkeypatch)
    _seed_directory_employee("EMP-1042", "maya@precedent.dev")

    base_payload = {
        "full_name": "Maya Patel",
        "employee_id": "EMP-1042",
        "official_email": "maya@precedent.dev",
        "phone_number": "+1-555-0142",
        "department": "Engineering",
        "designation": "Senior SRE",
        "team": "Platform",
        "password": "StrongPassword123!",
        "confirm_password": "StrongPassword123!",
        "accept_terms": True,
    }

    # Terms not accepted
    no_terms = client.post("/api/auth/register", json={**base_payload, "accept_terms": False})
    assert no_terms.status_code == 400

    # Weak password (missing uppercase/digits)
    weak_pw = client.post(
        "/api/auth/register",
        json={**base_payload, "password": "alllowercase", "confirm_password": "alllowercase"},
    )
    assert weak_pw.status_code == 400

    # Mismatched passwords
    mismatch = client.post(
        "/api/auth/register",
        json={**base_payload, "confirm_password": "DifferentPassword123!"},
    )
    assert mismatch.status_code == 400

    # Invalid email format
    bad_email = client.post(
        "/api/auth/register",
        json={**base_payload, "official_email": "not-an-email"},
    )
    assert bad_email.status_code == 400

    # Valid registration
    ok = client.post("/api/auth/register", json=base_payload)
    assert ok.status_code == 201

    # Empty login fields rejected
    empty_login = client.post("/api/auth/login", json={"identifier": "", "password": ""})
    assert empty_login.status_code == 422

    # Remember me false -> 8h (28800s)
    short_login = client.post(
        "/api/auth/login",
        json={"identifier": "maya@precedent.dev", "password": "StrongPassword123!", "remember_me": False},
    )
    assert short_login.status_code == 200
    assert "Max-Age=28800" in short_login.headers.get("set-cookie", "")

    # Remember me true -> 30d (2592000s)
    long_login = client.post(
        "/api/auth/login",
        json={"identifier": "maya@precedent.dev", "password": "StrongPassword123!", "remember_me": True},
    )
    assert long_login.status_code == 200
    assert "Max-Age=2592000" in long_login.headers.get("set-cookie", "")
