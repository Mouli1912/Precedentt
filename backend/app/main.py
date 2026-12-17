"""FastAPI app, router registration, health endpoint."""

from fastapi import FastAPI
from app.api import decisions

app = FastAPI(title="Precedent Incident Response API")
app.include_router(decisions.router)


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Health endpoint returning operational status."""
    return {"status": "ok"}
