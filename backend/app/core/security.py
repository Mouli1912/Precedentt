"""Security primitives: Argon2id password hashing, token hashing, and rate limiting."""

from __future__ import annotations

from collections import defaultdict, deque
import hashlib
import secrets
import threading
import time
from typing import Deque, Dict

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, status

_ph = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2, hash_len=32, salt_len=16)


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _ph.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2id hash."""
    try:
        return bool(_ph.verify(stored_hash, password))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def validate_password_strength(password: str) -> None:
    """Enforce baseline password complexity rules."""
    if len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )
    has_upper = any(ch.isupper() for ch in password)
    has_lower = any(ch.islower() for ch in password)
    has_digit = any(ch.isdigit() for ch in password)
    if not (has_upper and has_lower and has_digit):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must include uppercase, lowercase, and numeric characters.",
        )


def generate_token(nbytes: int = 32) -> str:
    """Generate a cryptographically secure URL-safe random token."""
    return secrets.token_urlsafe(nbytes)


def hash_token(raw_token: str) -> str:
    """Compute a SHA-256 hex digest for storing tokens safely."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter and lockout tracker."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._events: Dict[str, Deque[float]] = defaultdict(deque)
        self._lockouts: Dict[str, float] = {}

    def check_rate_limit(self, key: str, max_attempts: int, window_seconds: int) -> None:
        """Raise HTTP 429 if key exceeded max_attempts within window_seconds."""
        now = time.monotonic()
        with self._lock:
            locked_until = self._lockouts.get(key, 0.0)
            if locked_until > now:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please wait and try again.",
                )
            bucket = self._events[key]
            cutoff = now - window_seconds
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= max_attempts:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please try again shortly.",
                )
            bucket.append(now)

    def record_failure(self, key: str, max_failures: int = 5, lockout_seconds: int = 300) -> None:
        """Track failed login attempts and apply temporary lockout after threshold."""
        now = time.monotonic()
        with self._lock:
            bucket = self._events[f"fail:{key}"]
            cutoff = now - lockout_seconds
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            bucket.append(now)
            if len(bucket) >= max_failures:
                self._lockouts[f"login:{key}"] = now + lockout_seconds

    def clear_failures(self, key: str) -> None:
        """Reset failure tracking on successful authentication."""
        with self._lock:
            self._events.pop(f"fail:{key}", None)
            self._lockouts.pop(f"login:{key}", None)

    def reset(self) -> None:
        """Clear all rate-limit and lockout state (used in tests)."""
        with self._lock:
            self._events.clear()
            self._lockouts.clear()


rate_limiter = SlidingWindowRateLimiter()
