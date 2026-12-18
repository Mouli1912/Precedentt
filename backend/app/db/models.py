"""Data models for Precedent enterprise authentication and employee directory."""

from dataclasses import dataclass
from typing import Optional


@dataclass
class Role:
    """RBAC role definition."""

    id: int
    role_name: str
    permissions: str


@dataclass
class Employee:
    """Authorized company employee directory record."""

    id: int
    employee_id: str
    full_name: str
    official_email: str
    phone_number: str
    department: str
    designation: str
    team: str
    manager_id: Optional[str]
    employment_status: str
    created_at: str
    updated_at: str


@dataclass
class AuthenticatedUser:
    """Authenticated user account joined with employee directory and role."""

    user_id: int
    employee_pk: int
    employee_id: str
    email: str
    full_name: str
    phone_number: str
    department: str
    designation: str
    team: str
    employment_status: str
    account_status: str
    email_verified: bool
    role_id: int
    role_name: str
    permissions: str
