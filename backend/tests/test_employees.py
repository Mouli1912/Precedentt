"""Tests for RBAC, employee self-service profile, and admin employee management."""

from datetime import datetime, timezone
import sqlite3
from typing import Any

from fastapi.testclient import TestClient

from app.config import get_settings
from app.core.security import hash_password, rate_limiter
from app.db import session as db_session
from app.main import app


def _setup_client_with_admin(tmp_path: Any, monkeypatch: Any) -> TestClient:
    db_file = tmp_path / "test_rbac.db"
    monkeypatch.setenv("AUTH_DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("AUTH_SECRET_KEY", "test-secret-key-for-rbac")
    monkeypatch.setenv("AUTH_ENFORCE_API", "true")
    monkeypatch.setenv("AUTH_REQUIRE_EMAIL_VERIFICATION", "false")
    get_settings.cache_clear()
    rate_limiter.reset()
    db_session.init_db()

    now_iso = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(db_session._resolve_sqlite_path()) as conn:
        conn.execute(
            """
            INSERT INTO employees (
                employee_id, full_name, official_email, phone_number,
                department, designation, team, employment_status, created_at, updated_at
            ) VALUES ('EMP-1001', 'Alex Chen', 'alex@precedent.dev', '+1-555-0101', 'Engineering', 'Staff SRE', 'Platform', 'active', ?, ?)
            """,
            (now_iso, now_iso),
        )
        emp_pk = conn.execute("SELECT id FROM employees WHERE employee_id = 'EMP-1001'").fetchone()[0]
        admin_role_id = conn.execute("SELECT id FROM roles WHERE role_name = 'Administrator'").fetchone()[0]
        conn.execute(
            """
            INSERT INTO users (
                employee_pk, employee_id, email, password_hash, role_id,
                email_verified, account_status, created_at, updated_at
            ) VALUES (?, 'EMP-1001', 'alex@precedent.dev', ?, ?, 1, 'active', ?, ?)
            """,
            (emp_pk, hash_password("AdminPassword123!"), admin_role_id, now_iso, now_iso),
        )
        conn.commit()
    return TestClient(app)


def test_admin_employee_management_and_rbac_enforcement(tmp_path: Any, monkeypatch: Any) -> None:
    client = _setup_client_with_admin(tmp_path, monkeypatch)

    # Admin logs in
    admin_login = client.post(
        "/api/auth/login",
        json={"identifier": "alex@precedent.dev", "password": "AdminPassword123!"},
    )
    assert admin_login.status_code == 200

    # Admin creates an invited employee
    created = client.post(
        "/api/admin/employees",
        json={
            "employee_id": "EMP-1055",
            "full_name": "Jordan Lee",
            "official_email": "jordan@precedent.dev",
            "department": "Engineering",
            "designation": "SRE",
            "team": "Payments",
            "issue_invitation": True,
            "invite_role": "Employee",
        },
    )
    assert created.status_code == 201
    invite_code = created.json()["invite_code"]
    assert invite_code

    # List employees as admin
    listed = client.get("/api/admin/employees")
    assert listed.status_code == 200
    assert len(listed.json()) == 2

    # Admin logs out, new employee registers and logs in
    client.post("/api/auth/logout")
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jordan Lee",
            "employee_id": "EMP-1055",
            "official_email": "jordan@precedent.dev",
            "phone_number": "+1-555-0155",
            "department": "Engineering",
            "designation": "SRE",
            "team": "Payments",
            "password": "EmployeePassword123!",
            "confirm_password": "EmployeePassword123!",
            "invite_code": invite_code,
        },
    )
    assert reg.status_code == 201

    emp_login = client.post(
        "/api/auth/login",
        json={"identifier": "EMP-1055", "password": "EmployeePassword123!"},
    )
    assert emp_login.status_code == 200

    # Regular employee cannot access admin endpoints
    assert client.get("/api/admin/employees").status_code == 403

    # Regular employee can view and update permitted self-service fields
    me = client.get("/api/employees/me")
    assert me.status_code == 200
    assert me.json()["employee_id"] == "EMP-1055"

    patch = client.patch("/api/employees/me", json={"phone_number": "+1-555-9999"})
    assert patch.status_code == 200
    assert patch.json()["phone_number"] == "+1-555-9999"
