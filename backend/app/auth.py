"""Authentication helpers and session-cookie dependencies."""

import hashlib
from collections.abc import Callable
from datetime import datetime, timezone

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import AuthSession, User
from app.db.session import get_db_session

SESSION_COOKIE_NAME = "precedent_session"


def hash_session_token(token: str) -> str:
    """Hash an opaque session token before storing it in the database."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_current_user(
    session_token: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
    db: Session = Depends(get_db_session),
) -> User:
    """Resolve the current user from a valid, unexpired cookie session."""
    if not session_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required"
        )

    auth_session = db.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == hash_session_token(session_token),
            AuthSession.expires_at > datetime.now(timezone.utc),
        )
    )
    user = db.get(User, auth_session.user_id) if auth_session else None
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required"
        )
    return user


def require_roles(*roles: str) -> Callable[..., User]:
    """Build a dependency that permits only the listed server-side roles."""

    def check_role(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions"
            )
        return user

    return check_role
