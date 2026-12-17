"""Settings loaded from environment."""

import os
from functools import lru_cache
from pydantic import BaseModel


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
    database_url: str = os.getenv(
        "DATABASE_URL", "postgresql://precedent:precedent@localhost:5432/precedent_db"
    )
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    webhook_secret: str = os.getenv("WEBHOOK_SECRET", "")


@lru_cache
def get_settings() -> Settings:
    """Return loaded settings instance."""
    return Settings()
