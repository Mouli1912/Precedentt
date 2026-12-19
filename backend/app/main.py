"""FastAPI app, router registration, auth protection, CORS, and health endpoint."""

from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, decisions, employees, reflect
from app.config import get_settings
from app.db.session import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize authentication database tables and roles on startup."""
    init_db()
    yield


app = FastAPI(title="Precedent Incident Response API", lifespan=lifespan)

settings = get_settings()
origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip() and origin.strip() != "*"
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"],
)

app.include_router(auth.router)
app.include_router(employees.router)
app.include_router(admin.router)
app.include_router(
    decisions.router,
    dependencies=[Depends(auth.require_authenticated_employee)],
)
app.include_router(
    reflect.router,
    dependencies=[Depends(auth.require_authenticated_employee)],
)


@app.get("/health")
@app.get("/api/health")
async def health_check() -> dict[str, str]:
    """Health endpoint returning operational status."""
    return {"status": "ok"}
