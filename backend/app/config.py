"""Settings loaded from environment."""

import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel, Field

_REPO_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
if _REPO_ROOT_ENV.exists():
    load_dotenv(_REPO_ROOT_ENV)
load_dotenv()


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
    supabase_url: str = Field(default_factory=lambda: os.getenv("SUPABASE_URL", "").strip())
    supabase_anon_key: str = Field(default_factory=lambda: os.getenv("SUPABASE_ANON_KEY", "").strip())
    supabase_service_role_key: str = Field(
        default_factory=lambda: os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    )
    auth_database_url: str = Field(
        default_factory=lambda: os.getenv("AUTH_DATABASE_URL", "sqlite:///./precedent_auth.db")
    )
    auth_secret_key: str = Field(default_factory=lambda: os.getenv("AUTH_SECRET_KEY", ""))
    auth_allowed_domains: str = Field(
        default_factory=lambda: os.getenv("AUTH_ALLOWED_DOMAINS", "precedent.dev,company.internal")
    )
    auth_invite_code: str = Field(default_factory=lambda: os.getenv("AUTH_INVITE_CODE", ""))
    auth_allow_self_registration: bool = Field(
        default_factory=lambda: os.getenv("AUTH_ALLOW_SELF_REGISTRATION", "true").lower() == "true"
    )
    auth_enforce_api: bool = Field(
        default_factory=lambda: os.getenv("AUTH_ENFORCE_API", "true").lower() == "true"
    )
    auth_require_email_verification: bool = Field(
        default_factory=lambda: os.getenv("AUTH_REQUIRE_EMAIL_VERIFICATION", "false").lower() == "true"
    )
    auth_cookie_secure: bool = Field(
        default_factory=lambda: os.getenv("AUTH_COOKIE_SECURE", "false").lower() == "true"
    )
    auth_dev_expose_reset_token: bool = Field(
        default_factory=lambda: os.getenv("AUTH_DEV_EXPOSE_RESET_TOKEN", "false").lower() == "true"
    )
    app_base_url: str = Field(
        default_factory=lambda: os.getenv("APP_BASE_URL", "http://localhost:3000")
    )
    smtp_host: str = Field(default_factory=lambda: os.getenv("SMTP_HOST", ""))
    smtp_port: int = Field(default_factory=lambda: int(os.getenv("SMTP_PORT", "587")))
    smtp_user: str = Field(default_factory=lambda: os.getenv("SMTP_USER", ""))
    smtp_password: str = Field(default_factory=lambda: os.getenv("SMTP_PASSWORD", ""))
    smtp_from: str = Field(default_factory=lambda: os.getenv("SMTP_FROM", "noreply@precedent.dev"))
    cors_origins: str = Field(
        default_factory=lambda: os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://wchtx8l3-3000.inc1.devtunnels.ms",
        )
    )
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    webhook_secret: str = os.getenv("WEBHOOK_SECRET", "")


@lru_cache
def get_settings() -> Settings:
    """Return loaded settings instance."""
    return Settings()
