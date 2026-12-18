"""Administrator-only employee directory and account management endpoints."""

from datetime import datetime, timedelta, timezone
import sqlite3
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.api.auth import log_auth_audit, require_roles
from app.core.security import generate_token, hash_token
from app.db.models import AuthenticatedUser
from app.db.session import get_db_session

router = APIRouter(prefix="/api/admin", tags=["admin"])


class AdminEmployeeOut(BaseModel):
    """Employee directory record with optional account status."""

    employee_id: str
    full_name: str
    official_email: str
    phone_number: str
    department: str
    designation: str
    team: str
    employment_status: str
    account_status: Optional[str] = None
    role: Optional[str] = None


class AdminEmployeeCreateRequest(BaseModel):
    """Administrator request to add an authorized employee to the directory."""

    employee_id: str = Field(..., min_length=5, max_length=32)
    full_name: str = Field(..., min_length=2, max_length=120)
    official_email: str = Field(..., min_length=5, max_length=255)
    phone_number: str = Field(default="", max_length=32)
    department: str = Field(default="Engineering", max_length=80)
    designation: str = Field(default="SRE Engineer", max_length=80)
    team: str = Field(default="Platform SRE", max_length=80)
    manager_id: Optional[str] = Field(default=None, max_length=32)
    issue_invitation: bool = False
    invite_role: str = Field(default="Employee", max_length=64)


class AdminEmployeeCreateResponse(BaseModel):
    """Created employee directory record and optional one-time invite code."""

    employee: AdminEmployeeOut
    invite_code: Optional[str] = None


class AdminEmployeeUpdateRequest(BaseModel):
    """Administrator request to update employee details, status, or role."""

    department: Optional[str] = Field(default=None, max_length=80)
    designation: Optional[str] = Field(default=None, max_length=80)
    team: Optional[str] = Field(default=None, max_length=80)
    employment_status: Optional[str] = Field(default=None, pattern="^(active|suspended|terminated)$")
    account_status: Optional[str] = Field(default=None, pattern="^(active|suspended|pending)$")
    role: Optional[str] = Field(default=None, max_length=64)


@router.get("/employees", response_model=List[AdminEmployeeOut])
def list_employees(
    _admin: AuthenticatedUser = Depends(require_roles("Super Admin", "Administrator")),
    db: sqlite3.Connection = Depends(get_db_session),
) -> List[AdminEmployeeOut]:
    """List all employees in the company directory."""
    rows = db.execute(
        """
        SELECT
            e.employee_id, e.full_name, e.official_email, e.phone_number,
            e.department, e.designation, e.team, e.employment_status,
            u.account_status, r.role_name
        FROM employees e
        LEFT JOIN users u ON u.employee_pk = e.id
        LEFT JOIN roles r ON r.id = u.role_id
        ORDER BY e.employee_id ASC
        """
    ).fetchall()
    return [
        AdminEmployeeOut(
            employee_id=str(row["employee_id"]),
            full_name=str(row["full_name"]),
            official_email=str(row["official_email"]),
            phone_number=str(row["phone_number"]),
            department=str(row["department"]),
            designation=str(row["designation"]),
            team=str(row["team"]),
            employment_status=str(row["employment_status"]),
            account_status=str(row["account_status"]) if row["account_status"] else None,
            role=str(row["role_name"]) if row["role_name"] else None,
        )
        for row in rows
    ]


@router.post("/employees", response_model=AdminEmployeeCreateResponse, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: AdminEmployeeCreateRequest,
    request: Request,
    admin: AuthenticatedUser = Depends(require_roles("Super Admin", "Administrator")),
    db: sqlite3.Connection = Depends(get_db_session),
) -> AdminEmployeeCreateResponse:
    """Create an authorized employee directory entry and optionally issue an invitation."""
    emp_id = payload.employee_id.strip().upper()
    email = payload.official_email.strip().lower()
    existing = db.execute(
        "SELECT id FROM employees WHERE employee_id = ? OR LOWER(official_email) = ?",
        (emp_id, email),
    ).fetchone()
    if existing:
        raise HTTPException(status_code=409, detail="Employee ID or official email already exists.")

    now_iso = datetime.now(timezone.utc).isoformat()
    db.execute(
        """
        INSERT INTO employees (
            employee_id, full_name, official_email, phone_number,
            department, designation, team, manager_id, employment_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
        """,
        (
            emp_id,
            payload.full_name.strip(),
            email,
            payload.phone_number.strip(),
            payload.department.strip(),
            payload.designation.strip(),
            payload.team.strip(),
            payload.manager_id.strip().upper() if payload.manager_id else None,
            now_iso,
            now_iso,
        ),
    )

    raw_invite_code: Optional[str] = None
    if payload.issue_invitation:
        role_row = db.execute("SELECT id FROM roles WHERE role_name = ?", (payload.invite_role,)).fetchone()
        if not role_row:
            raise HTTPException(status_code=400, detail="Invalid role specified for invitation.")
        raw_invite_code = generate_token(12)
        db.execute(
            """
            INSERT INTO employee_invitations (
                employee_id, official_email, department, designation, team,
                role_id, invite_code_hash, expires_at, used, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                emp_id,
                email,
                payload.department.strip(),
                payload.designation.strip(),
                payload.team.strip(),
                int(role_row["id"]),
                hash_token(raw_invite_code),
                (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
                now_iso,
            ),
        )

    db.commit()
    ip = request.client.host if request.client else ""
    log_auth_audit(
        db,
        "admin_employee_created",
        user_id=admin.user_id,
        employee_id=emp_id,
        ip_address=ip,
        detail=f"created_by={admin.employee_id}",
    )

    return AdminEmployeeCreateResponse(
        employee=AdminEmployeeOut(
            employee_id=emp_id,
            full_name=payload.full_name.strip(),
            official_email=email,
            phone_number=payload.phone_number.strip(),
            department=payload.department.strip(),
            designation=payload.designation.strip(),
            team=payload.team.strip(),
            employment_status="active",
        ),
        invite_code=raw_invite_code,
    )


@router.patch("/employees/{employee_id}", response_model=AdminEmployeeOut)
def update_employee(
    employee_id: str,
    payload: AdminEmployeeUpdateRequest,
    request: Request,
    admin: AuthenticatedUser = Depends(require_roles("Super Admin", "Administrator")),
    db: sqlite3.Connection = Depends(get_db_session),
) -> AdminEmployeeOut:
    """Update an employee's directory details, account status, or role."""
    emp_id = employee_id.strip().upper()
    row = db.execute("SELECT * FROM employees WHERE employee_id = ?", (emp_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Employee not found.")

    if emp_id == admin.employee_id and (payload.employment_status in {"suspended", "terminated"} or payload.account_status == "suspended"):
        raise HTTPException(status_code=400, detail="Administrators cannot suspend their own account.")

    now_iso = datetime.now(timezone.utc).isoformat()
    next_dept = payload.department.strip() if payload.department is not None else str(row["department"])
    next_desig = payload.designation.strip() if payload.designation is not None else str(row["designation"])
    next_team = payload.team.strip() if payload.team is not None else str(row["team"])
    next_emp_status = payload.employment_status or str(row["employment_status"])

    db.execute(
        """
        UPDATE employees
        SET department = ?, designation = ?, team = ?, employment_status = ?, updated_at = ?
        WHERE id = ?
        """,
        (next_dept, next_desig, next_team, next_emp_status, now_iso, int(row["id"])),
    )

    user_row = db.execute("SELECT id, account_status, role_id FROM users WHERE employee_pk = ?", (int(row["id"]),)).fetchone()
    if user_row:
        if payload.role is not None:
            if payload.role == "Super Admin" and admin.role_name != "Super Admin":
                raise HTTPException(status_code=403, detail="Only Super Admin can assign Super Admin role.")
            role_row = db.execute("SELECT id FROM roles WHERE role_name = ?", (payload.role,)).fetchone()
            if not role_row:
                raise HTTPException(status_code=400, detail="Invalid role specified.")
            db.execute("UPDATE users SET role_id = ?, updated_at = ? WHERE id = ?", (int(role_row["id"]), now_iso, int(user_row["id"])))

        if payload.account_status is not None:
            db.execute("UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?", (payload.account_status, now_iso, int(user_row["id"])))
            if payload.account_status == "suspended":
                db.execute("DELETE FROM sessions WHERE user_id = ?", (int(user_row["id"]),))

        if next_emp_status != "active":
            db.execute("DELETE FROM sessions WHERE user_id = ?", (int(user_row["id"]),))

    db.commit()
    ip = request.client.host if request.client else ""
    log_auth_audit(
        db,
        "admin_employee_updated",
        user_id=admin.user_id,
        employee_id=emp_id,
        ip_address=ip,
        detail=f"updated_by={admin.employee_id}",
    )

    updated = db.execute(
        """
        SELECT
            e.employee_id, e.full_name, e.official_email, e.phone_number,
            e.department, e.designation, e.team, e.employment_status,
            u.account_status, r.role_name
        FROM employees e
        LEFT JOIN users u ON u.employee_pk = e.id
        LEFT JOIN roles r ON r.id = u.role_id
        WHERE e.employee_id = ?
        """,
        (emp_id,),
    ).fetchone()
    return AdminEmployeeOut(
        employee_id=str(updated["employee_id"]),
        full_name=str(updated["full_name"]),
        official_email=str(updated["official_email"]),
        phone_number=str(updated["phone_number"]),
        department=str(updated["department"]),
        designation=str(updated["designation"]),
        team=str(updated["team"]),
        employment_status=str(updated["employment_status"]),
        account_status=str(updated["account_status"]) if updated["account_status"] else None,
        role=str(updated["role_name"]) if updated["role_name"] else None,
    )
