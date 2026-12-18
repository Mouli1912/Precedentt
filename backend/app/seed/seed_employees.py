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
    ("EMP-1001", "Alex Chen", "alex@precedent.dev", "+1-555-0101", "Engineering", "Staff SRE", "Platform SRE"),
    ("EMP-1042", "Maya Patel", "maya@precedent.dev", "+1-555-0142", "Engineering", "Senior SRE", "Checkout Reliability"),
    ("EMP-1088", "Jordan Lee", "jordan@precedent.dev", "+1-555-0188", "Engineering", "Incident Commander", "Core Infrastructure"),
]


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
