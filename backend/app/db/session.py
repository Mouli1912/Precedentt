"""Engine and session factory."""

from functools import lru_cache
from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings


@lru_cache
def get_engine() -> Engine:
    """Create the database engine when the application starts using configured credentials."""
    database_url = get_settings().database_url
    if not database_url:
        raise RuntimeError("Set DATABASE_URL or POSTGRES_PASSWORD in the environment")
    return create_engine(database_url, pool_pre_ping=True)


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    """Return the shared database session factory."""
    return sessionmaker(bind=get_engine(), autoflush=False, autocommit=False)


def get_db_session() -> Generator[Session, None, None]:
    """Provide database session generator."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
