"""FastAPI app, router registration, health endpoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, decisions
from app.config import get_settings
from app.db.models import Base
from app.db.session import get_engine

app = FastAPI(title="Precedent Incident Response API")
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_allowed_origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def create_database_tables() -> None:
    """Create application tables when the API starts."""
    Base.metadata.create_all(bind=get_engine())


app.include_router(auth.router)
app.include_router(decisions.router)


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Health endpoint returning operational status."""
    return {"status": "ok"}
