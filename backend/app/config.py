"""Settings loaded from environment."""

import os
from functools import lru_cache
from pydantic import BaseModel
from dotenv import load_dotenv
from sqlalchemy.engine import URL

load_dotenv()


def _database_url() -> str:
    """Build a database URL from environment-only credentials."""
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        return database_url

    password = os.getenv("POSTGRES_PASSWORD")
    if not password:
        return ""
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("POSTGRES_USER", "precedent"),
        password=password,
        host=os.getenv("DATABASE_HOST", "localhost"),
        port=5432,
        database=os.getenv("POSTGRES_DB", "precedent_db"),
    ).render_as_string(hide_password=False)


class Settings(BaseModel):
    """Application settings configuration."""

    hindsight_base_url: str = os.getenv("HINDSIGHT_BASE_URL", "http://localhost:8888")
    hindsight_api_key: str = os.getenv("HINDSIGHT_API_KEY", "")
    hindsight_bank_id: str = os.getenv("HINDSIGHT_BANK_ID", "precedent-team-memory")
    groq_api_key: str = os.getenv("GROQ_API_KEY", "")
    llm_primary: str = os.getenv("LLM_PRIMARY", "llama-3.3-70b-versatile")
    llm_fallback: str = os.getenv("LLM_FALLBACK", "llama-3.1-8b-instant")
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "")
    anthropic_model: str = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-20250514")
    decision_llm_provider: str = os.getenv("DECISION_LLM_PROVIDER", "anthropic")
    database_url: str = _database_url()
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    webhook_secret: str = os.getenv("WEBHOOK_SECRET", "")
    cookie_secure: bool = os.getenv("COOKIE_SECURE", "false").lower() == "true"
    session_lifetime_days: int = int(os.getenv("SESSION_LIFETIME_DAYS", "7"))
    cors_allowed_origins: list[str] = os.getenv(
        "CORS_ALLOWED_ORIGINS", "http://localhost:3000"
    ).split(",")


@lru_cache
def get_settings() -> Settings:
    """Return loaded settings instance."""
    return Settings()
