"""Seed authorized company employees into the Precedent directory.

Usage (from backend/):
    python -m app.seed.seed_employees

Optional environment variables for bootstrapping an initial Super Admin account:
    SEED_ADMIN_ID=EMP-1001
    SEED_ADMIN_EMAIL=admin@precedent.dev
    SEED_ADMIN_PASSWORD=<strong-password>
"""

from datetime import datetime, timezone
import os
import sqlite3

from app.core.security import hash_password
from app.db.session import _resolve_sqlite_path, init_db

DIRECTORY_EMPLOYEES = [
    ("EMP-1000", "Demo User", "demo@precedent.dev", "+1-555-0100", "Engineering", "On-Call Engineer", "Platform SRE"),
    ("EMP-1001", "Alex Chen", "alex@precedent.dev", "+1-555-0101", "Engineering", "Staff SRE", "Platform SRE"),
    ("EMP-1042", "Maya Patel", "maya@precedent.dev", "+1-555-0142", "Engineering", "Senior SRE", "Checkout Reliability"),
    ("EMP-1088", "Jordan Lee", "jordan@precedent.dev", "+1-555-0188", "Engineering", "Incident Commander", "Core Infrastructure"),
]

DEFAULT_DEMO_ID = "EMP-1000"
DEFAULT_DEMO_EMAIL = "demo@precedent.dev"
DEFAULT_DEMO_PASSWORD = "DemoUser123!"


def seed_directory() -> None:
    """Insert authorized directory entries if missing, and bootstrap admin if configured."""
    init_db()
    now_iso = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(_resolve_sqlite_path()) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        for emp_id, name, email, phone, dept, desig, team in DIRECTORY_EMPLOYEES:
            conn.execute(
                """
                INSERT OR IGNORE INTO employees (
                    employee_id, full_name, official_email, phone_number,
                    department, designation, team, employment_status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
                """,
                (emp_id, name, email, phone, dept, desig, team, now_iso, now_iso),
            )

        demo_enabled = os.getenv("SEED_DEMO_ENABLED", "true").strip().lower() == "true"
        demo_email = os.getenv("SEED_DEMO_EMAIL", DEFAULT_DEMO_EMAIL).strip().lower()
        demo_password = os.getenv("SEED_DEMO_PASSWORD", DEFAULT_DEMO_PASSWORD).strip()
        demo_id = os.getenv("SEED_DEMO_ID", DEFAULT_DEMO_ID).strip().upper()
        if demo_enabled and demo_email and demo_password:
            demo_emp = conn.execute("SELECT id FROM employees WHERE employee_id = ?", (demo_id,)).fetchone()
            emp_role = conn.execute("SELECT id FROM roles WHERE role_name = 'Employee'").fetchone()
            if demo_emp and emp_role:
                existing_demo = conn.execute("SELECT id FROM users WHERE employee_id = ?", (demo_id,)).fetchone()
                if not existing_demo:
                    conn.execute(
                        """
                        INSERT INTO users (
                            employee_pk, employee_id, email, password_hash, role_id,
                            email_verified, account_status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, 1, 'active', ?, ?)
                        """,
                        (
                            int(demo_emp[0]),
                            demo_id,
                            demo_email,
                            hash_password(demo_password),
                            int(emp_role[0]),
                            now_iso,
                            now_iso,
                        ),
                    )

        admin_email = os.getenv("SEED_ADMIN_EMAIL", "").strip().lower()
        admin_password = os.getenv("SEED_ADMIN_PASSWORD", "").strip()
        admin_id = os.getenv("SEED_ADMIN_ID", "EMP-1001").strip().upper()
        if admin_email and admin_password:
            emp = conn.execute("SELECT id FROM employees WHERE employee_id = ?", (admin_id,)).fetchone()
            role = conn.execute("SELECT id FROM roles WHERE role_name = 'Super Admin'").fetchone()
            if emp and role:
                existing_user = conn.execute("SELECT id FROM users WHERE employee_id = ?", (admin_id,)).fetchone()
                if not existing_user:
                    conn.execute(
                        """
                        INSERT INTO users (
                            employee_pk, employee_id, email, password_hash, role_id,
                            email_verified, account_status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, 1, 'active', ?, ?)
                        """,
                        (
                            int(emp[0]),
                            admin_id,
                            admin_email,
                            hash_password(admin_password),
                            int(role[0]),
                            now_iso,
                            now_iso,
                        ),
                    )
        conn.commit()
    print("Seeded Precedent employee directory.")


if __name__ == "__main__":
    seed_directory()
