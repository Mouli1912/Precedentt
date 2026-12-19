"""Database initialization, schema migrations, and Supabase/SQLite helpers."""

from datetime import datetime, timezone
import json
import logging
from pathlib import Path
import sqlite3
from typing import Any, Dict, Generator, List, Optional

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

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
    if is_supabase_configured():
        client = get_supabase_client(use_service_role=True)
        if client:
            try:
                existing = client.select("roles", {"select": "id,role_name"})
                existing_names = {str(r.get("role_name")) for r in existing}
                for role_name, perms in DEFAULT_ROLES:
                    if role_name not in existing_names:
                        client.insert("roles", {"role_name": role_name, "permissions": json.dumps(perms)})
                logger.info("Connected to Supabase Cloud database.")
                return
            except Exception as exc:
                logger.warning("Supabase init_db check failed (%s); falling back to SQLite.", exc)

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


def is_supabase_configured() -> bool:
    """Return True when Supabase Cloud URL and API key are configured."""
    settings = get_settings()
    return bool(settings.supabase_url and (settings.supabase_anon_key or settings.supabase_service_role_key))


class SupabaseRestClient:
    """Supabase PostgREST client supporting both RLS user JWTs and service-role access."""

    def __init__(self, base_url: str, api_key: str, bearer_token: Optional[str] = None) -> None:
        self.rest_url = f"{base_url.rstrip('/')}/rest/v1"
        self.headers = {
            "apikey": api_key,
            "Authorization": f"Bearer {bearer_token or api_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    def select(self, table: str, params: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(f"{self.rest_url}/{table}", headers=self.headers, params=params or {})
            res.raise_for_status()
            data = res.json()
            return data if isinstance(data, list) else []

    def insert(self, table: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        with httpx.Client(timeout=10.0) as client:
            res = client.post(f"{self.rest_url}/{table}", headers=self.headers, json=payload)
            res.raise_for_status()
            data = res.json()
            if isinstance(data, list) and data:
                return data[0]
            return data if isinstance(data, dict) else {}

    def update(self, table: str, params: Dict[str, str], payload: Dict[str, Any]) -> List[Dict[str, Any]]:
        with httpx.Client(timeout=10.0) as client:
            res = client.patch(f"{self.rest_url}/{table}", headers=self.headers, params=params, json=payload)
            res.raise_for_status()
            data = res.json()
            return data if isinstance(data, list) else []

    def delete(self, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
        with httpx.Client(timeout=10.0) as client:
            res = client.delete(f"{self.rest_url}/{table}", headers=self.headers, params=params)
            res.raise_for_status()
            data = res.json()
            return data if isinstance(data, list) else []


class SupabaseAuthClient:
    """Supabase GoTrue Auth API client for email/password auth and JWT verification."""

    def __init__(self, base_url: str, anon_key: str, service_role_key: str = "") -> None:
        self.auth_url = f"{base_url.rstrip('/')}/auth/v1"
        self.anon_key = anon_key or service_role_key
        self.service_role_key = service_role_key

    def _headers(self, token: Optional[str] = None, admin: bool = False) -> Dict[str, str]:
        key = self.service_role_key if admin and self.service_role_key else self.anon_key
        return {
            "apikey": key,
            "Authorization": f"Bearer {token or key}",
            "Content-Type": "application/json",
        }

    def sign_up(
        self,
        email: str,
        password: str,
        metadata: Dict[str, Any],
        auto_confirm: bool = True,
    ) -> Dict[str, Any]:
        with httpx.Client(timeout=10.0) as client:
            if auto_confirm and self.service_role_key:
                res = client.post(
                    f"{self.auth_url}/admin/users",
                    headers=self._headers(admin=True),
                    json={
                        "email": email,
                        "password": password,
                        "email_confirm": True,
                        "user_metadata": metadata,
                    },
                )
            else:
                res = client.post(
                    f"{self.auth_url}/signup",
                    headers=self._headers(),
                    json={"email": email, "password": password, "data": metadata},
                )
            res.raise_for_status()
            data = res.json()
            return data.get("user", data) if isinstance(data, dict) else {}

    def sign_in_with_password(self, email: str, password: str) -> Dict[str, Any]:
        with httpx.Client(timeout=10.0) as client:
            res = client.post(
                f"{self.auth_url}/token",
                params={"grant_type": "password"},
                headers=self._headers(),
                json={"email": email, "password": password},
            )
            res.raise_for_status()
            return res.json()

    def get_user(self, access_token: str) -> Optional[Dict[str, Any]]:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(f"{self.auth_url}/user", headers=self._headers(token=access_token))
            if res.status_code in (401, 403):
                return None
            res.raise_for_status()
            return res.json()

    def sign_out(self, access_token: str) -> None:
        with httpx.Client(timeout=10.0) as client:
            client.post(f"{self.auth_url}/logout", headers=self._headers(token=access_token))

    def recover_password(self, email: str) -> None:
        with httpx.Client(timeout=10.0) as client:
            res = client.post(
                f"{self.auth_url}/recover",
                headers=self._headers(),
                json={"email": email},
            )
            res.raise_for_status()


def get_supabase_client(
    user_token: Optional[str] = None,
    use_service_role: bool = False,
) -> Optional[SupabaseRestClient]:
    """Return a Supabase PostgREST client (RLS user JWT by default, or service role when needed)."""
    if not is_supabase_configured():
        return None
    settings = get_settings()
    if use_service_role and settings.supabase_service_role_key:
        return SupabaseRestClient(settings.supabase_url, settings.supabase_service_role_key)
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    return SupabaseRestClient(settings.supabase_url, api_key, bearer_token=user_token)


def get_supabase_auth() -> Optional[SupabaseAuthClient]:
    """Return a Supabase Auth client when configured."""
    if not is_supabase_configured():
        return None
    settings = get_settings()
    return SupabaseAuthClient(
        settings.supabase_url,
        settings.supabase_anon_key,
        settings.supabase_service_role_key,
    )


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
