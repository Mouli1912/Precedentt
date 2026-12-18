"""SQLite database initialization, schema migrations, and session helper."""

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from typing import Generator

from app.config import get_settings

DEFAULT_ROLES = [
    ("Super Admin", ["*"]),
    ("Administrator", ["employees:read", "employees:write", "users:manage", "incidents:all"]),
    ("Manager", ["team:read", "incidents:all", "decisions:all"]),
    ("Employee", ["incidents:all", "decisions:all", "profile:self"]),
]


def _resolve_sqlite_path() -> str:
    url = get_settings().auth_database_url
    if url.startswith("sqlite:///"):
        raw_path = url[len("sqlite:///"):]
        path = Path(raw_path)
        if not path.is_absolute():
            path = Path.cwd() / path
        path.parent.mkdir(parents=True, exist_ok=True)
        return str(path)
    return str(Path.cwd() / "precedent_auth.db")


def init_db() -> None:
    """Create enterprise authentication tables, indexes, and default RBAC roles."""
    db_path = _resolve_sqlite_path()
    now_iso = datetime.now(timezone.utc).isoformat()
    needs_reinit = False
    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS roles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role_name TEXT NOT NULL UNIQUE,
                permissions TEXT NOT NULL DEFAULT '[]'
            );
            """
        )

        # Migrate away from earlier prototype table if it lacked official_email
        existing_emp = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='employees';"
        ).fetchone()
        if existing_emp:
            cols = {row[1] for row in conn.execute("PRAGMA table_info(employees);").fetchall()}
            if cols and "official_email" not in cols:
                conn.execute("DROP TABLE IF EXISTS password_reset_tokens;")
                conn.execute("DROP TABLE IF EXISTS employees;")
                conn.commit()
                needs_reinit = True

    if needs_reinit:
        init_db()
        return

    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employee_id TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                official_email TEXT NOT NULL UNIQUE,
                phone_number TEXT NOT NULL DEFAULT '',
                department TEXT NOT NULL DEFAULT 'Engineering',
                designation TEXT NOT NULL DEFAULT 'SRE Engineer',
                team TEXT NOT NULL DEFAULT 'Platform SRE',
                manager_id TEXT,
                employment_status TEXT NOT NULL DEFAULT 'active',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employee_pk INTEGER NOT NULL UNIQUE REFERENCES employees(id) ON DELETE CASCADE,
                employee_id TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role_id INTEGER NOT NULL REFERENCES roles(id),
                email_verified INTEGER NOT NULL DEFAULT 0,
                account_status TEXT NOT NULL DEFAULT 'active',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                session_token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS employee_invitations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employee_id TEXT NOT NULL UNIQUE,
                official_email TEXT NOT NULL UNIQUE,
                department TEXT NOT NULL DEFAULT 'Engineering',
                designation TEXT NOT NULL DEFAULT 'SRE Engineer',
                team TEXT NOT NULL DEFAULT 'Platform SRE',
                role_id INTEGER NOT NULL REFERENCES roles(id),
                invite_code_hash TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS email_verification_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS auth_audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                employee_id TEXT,
                event_type TEXT NOT NULL,
                ip_address TEXT NOT NULL DEFAULT '',
                detail TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            """
        )

        # Indexes for fast lookups
        conn.execute("CREATE INDEX IF NOT EXISTS idx_employees_emp_id ON employees(employee_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(official_email);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_users_emp_id ON users(employee_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(session_token_hash);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_audit_created ON auth_audit_logs(created_at);")

        for role_name, perms in DEFAULT_ROLES:
            conn.execute(
                "INSERT OR IGNORE INTO roles (role_name, permissions) VALUES (?, ?)",
                (role_name, json.dumps(perms)),
            )

        _ = now_iso
        conn.commit()


def get_db_session() -> Generator[sqlite3.Connection, None, None]:
    """Provide a per-request SQLite connection."""
    init_db()
    conn = sqlite3.connect(_resolve_sqlite_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()
