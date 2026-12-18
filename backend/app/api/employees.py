"""Authenticated employee self-service profile endpoints."""

from datetime import datetime, timezone
import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.auth import EmployeeProfileOut, require_authenticated_employee, _to_profile_out
from app.db.models import AuthenticatedUser
from app.db.session import get_db_session

router = APIRouter(prefix="/api/employees", tags=["employees"])


class EmployeeSelfUpdateRequest(BaseModel):
    """Permitted personal profile updates (roles/permissions cannot be changed here)."""

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone_number: Optional[str] = Field(default=None, max_length=32)


@router.get("/me", response_model=EmployeeProfileOut)
def get_my_employee_profile(
    user: AuthenticatedUser = Depends(require_authenticated_employee),
) -> EmployeeProfileOut:
    """Return the authenticated employee's profile."""
    return _to_profile_out(user)


@router.patch("/me", response_model=EmployeeProfileOut)
def update_my_employee_profile(
    payload: EmployeeSelfUpdateRequest,
    user: AuthenticatedUser = Depends(require_authenticated_employee),
    db: sqlite3.Connection = Depends(get_db_session),
) -> EmployeeProfileOut:
    """Update permitted personal profile fields for the authenticated employee."""
    next_name = payload.full_name.strip() if payload.full_name is not None else user.full_name
    next_phone = payload.phone_number.strip() if payload.phone_number is not None else user.phone_number
    now_iso = datetime.now(timezone.utc).isoformat()
    db.execute(
        "UPDATE employees SET full_name = ?, phone_number = ?, updated_at = ? WHERE id = ?",
        (next_name, next_phone, now_iso, user.employee_pk),
    )
    db.commit()
    user.full_name = next_name
    user.phone_number = next_phone
    return _to_profile_out(user)
