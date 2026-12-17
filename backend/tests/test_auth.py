"""Tests for account validation, password hashing, and role authorization."""

import pytest
from argon2.exceptions import VerifyMismatchError
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.auth import Credentials, password_hasher, router as auth_router
from app.auth import hash_session_token, require_roles
from app.db.models import AuthSession, Base, User
from app.db.session import get_db_session


def test_credentials_normalize_email_and_require_password_length() -> None:
    credentials = Credentials(email="  Person@Example.com ", password="long-enough")

    assert credentials.email == "person@example.com"
    with pytest.raises(ValueError):
        Credentials(email="not-an-email", password="long-enough")
    with pytest.raises(ValueError):
        Credentials(email="person@example.com", password="short")


def test_password_hash_is_not_the_password_and_verifies() -> None:
    password = "correct horse battery staple"
    password_hash = password_hasher.hash(password)

    assert password_hash != password
    assert password_hasher.verify(password_hash, password)
    with pytest.raises(VerifyMismatchError):
        password_hasher.verify(password_hash, "incorrect password")


def test_session_token_is_stored_as_a_one_way_digest() -> None:
    token = "opaque-session-token"

    assert hash_session_token(token) != token
    assert hash_session_token(token) == hash_session_token(token)


def test_viewer_cannot_use_an_sre_or_admin_role_guard() -> None:
    viewer = User(email="viewer@example.com", password_hash="hash", role="viewer")
    sre = User(email="sre@example.com", password_hash="hash", role="SRE")
    guard = require_roles("admin", "SRE")

    with pytest.raises(HTTPException) as error:
        guard(viewer)

    assert error.value.status_code == 403
    assert guard(sre) is sre


def test_signup_login_profile_logout_and_role_enforcement() -> None:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    test_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_db_session():
        db = test_session()
        try:
            yield db
        finally:
            db.close()

    app = FastAPI()
    app.include_router(auth_router)
    app.dependency_overrides[get_db_session] = override_db_session

    try:
        with TestClient(app) as client:
            signup = client.post(
                "/auth/signup",
                json={
                    "email": "new-user@example.com",
                    "password": "a-secure-password",
                    "role": "admin",
                },
            )
            assert signup.status_code == 201
            assert signup.json()["role"] == "viewer"
            assert "httponly" in signup.headers["set-cookie"].lower()

            with test_session() as db:
                user = db.scalar(select(User).where(User.email == "new-user@example.com"))
                assert user is not None
                assert user.password_hash != "a-secure-password"
                assert password_hasher.verify(user.password_hash, "a-secure-password")
                stored_session = db.scalar(select(AuthSession))
                assert stored_session is not None
                assert stored_session.token_hash != client.cookies.get("precedent_session")

            assert client.get("/auth/me").json()["role"] == "viewer"
            assert (
                client.patch("/auth/users/1/role", json={"role": "admin"}).status_code
                == 403
            )
            assert client.post("/auth/logout").status_code == 204
            assert client.get("/auth/me").status_code == 401
            assert (
                client.post(
                    "/auth/login",
                    json={"email": "new-user@example.com", "password": "wrong-password"},
                ).status_code
                == 401
            )
            assert (
                client.post(
                    "/auth/login",
                    json={"email": "new-user@example.com", "password": "a-secure-password"},
                ).status_code
                == 200
            )
            assert client.get("/auth/me").status_code == 200
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
