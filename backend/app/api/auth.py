"""Account creation, login, logout, and profile endpoints."""

import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, VerifyMismatchError
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import SESSION_COOKIE_NAME, get_current_user, hash_session_token, require_roles
from app.config import get_settings
from app.db.models import AuthSession, User
from app.db.session import get_db_session

router = APIRouter(prefix="/auth", tags=["auth"])
password_hasher = PasswordHasher()
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Credentials(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if len(normalized) > 254 or not EMAIL_PATTERN.fullmatch(normalized):
            raise ValueError("A valid email address is required")
        return normalized

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 8 or len(value) > 128:
            raise ValueError("Password must be between 8 and 128 characters")
        return value


class RoleUpdate(BaseModel):
    role: Literal["admin", "SRE", "viewer"]


def _user_payload(user: User) -> dict[str, object]:
    return {"id": user.id, "email": user.email, "role": user.role}


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_lifetime_days * 24 * 60 * 60,
        path="/",
    )


def _create_session(user: User, db: Session, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(
        days=get_settings().session_lifetime_days
    )
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=hash_session_token(token),
            expires_at=expires_at,
        )
    )
    db.commit()
    _set_session_cookie(response, token)


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(
    credentials: Credentials,
    response: Response,
    db: Session = Depends(get_db_session),
) -> dict[str, object]:
    """Create a viewer account; role is never accepted from the signup request."""
    user = User(
        email=credentials.email,
        password_hash=password_hasher.hash(credentials.password),
        role="viewer",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists"
        ) from exc
    db.refresh(user)
    _create_session(user, db, response)
    return _user_payload(user)


@router.post("/login")
def login(
    credentials: Credentials,
    response: Response,
    db: Session = Depends(get_db_session),
) -> dict[str, object]:
    """Verify credentials and issue an opaque httpOnly session cookie."""
    user = db.scalar(select(User).where(User.email == credentials.email))
    valid_password = False
    if user is not None:
        try:
            valid_password = password_hasher.verify(user.password_hash, credentials.password)
        except (VerifyMismatchError, VerificationError):
            valid_password = False
    if not valid_password or user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password"
        )
    _create_session(user, db, response)
    return _user_payload(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    session_token: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
    db: Session = Depends(get_db_session),
) -> Response:
    """Revoke the current session and clear its browser cookie."""
    if session_token:
        auth_session = db.scalar(
            select(AuthSession).where(
                AuthSession.token_hash == hash_session_token(session_token)
            )
        )
        if auth_session is not None:
            db.delete(auth_session)
            db.commit()
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        secure=get_settings().cookie_secure,
        samesite="lax",
        path="/",
    )
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me")
def profile(user: User = Depends(get_current_user)) -> dict[str, object]:
    """Return the authenticated user's public profile."""
    return _user_payload(user)


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db_session),
    _admin: User = Depends(require_roles("admin")),
) -> dict[str, object]:
    """Allow only an administrator to assign an account role."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return _user_payload(user)
