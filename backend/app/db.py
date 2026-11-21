"""Database engine, schema creation and the per-request connection."""

from __future__ import annotations

import os
from collections.abc import Iterator
from datetime import datetime
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Engine, create_engine, event, inspect
from sqlalchemy.engine import Connection, CursorResult
from sqlalchemy.sql import text

from .schema import metadata

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


def database_path() -> Path:
    """The database file, from ``ACCOUNTABLE_DB_PATH`` or the repo default."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    if not configured:
        return DEFAULT_DB_PATH
    path = Path(configured).expanduser()
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path


def create_sqlite_engine(path: str | Path) -> Engine:
    """Open (or create) a SQLite engine with foreign keys on every connection."""
    db_path = Path(path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection, _record) -> None:  # type: ignore[no-untyped-def]
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def create_schema(engine: Engine) -> None:
    metadata.create_all(engine)


def drop_schema(engine: Engine) -> None:
    metadata.drop_all(engine)


def reset_schema(engine: Engine) -> None:
    """Drop and recreate every table. Used by the seed command and tests."""
    drop_schema(engine)
    create_schema(engine)


def initialize_database(
    engine: Engine, now: datetime, seed_if_new: bool = True
) -> dict[str, int] | None:
    """Create missing tables and seed only a brand-new database.

    ``organizations`` is the canary: if it existed before schema creation the
    database is considered existing and is never re-seeded, even when empty.
    Returns seed counts when seeding happened, otherwise ``None``.
    """
    existed = inspect(engine).has_table("organizations")
    create_schema(engine)
    if existed or not seed_if_new:
        return None
    from .seed import seed_database

    return seed_database(engine, now=now)


def connection_is_healthy(engine: Engine) -> bool:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True


def connection_dependency(request: Request) -> Iterator:
    """FastAPI dependency: one connection per request, closed afterwards."""
    engine: Engine = request.app.state.engine
    with engine.connect() as connection:
        yield connection


ConnectionDep = Annotated[Connection, Depends(connection_dependency)]


def inserted_id(result: CursorResult[Any]) -> int:
    """The primary key from an insert, which SQLAlchemy types as optional."""
    primary_key = result.inserted_primary_key
    if primary_key is None:
        raise RuntimeError("Insert did not return a primary key")
    return int(primary_key[0])
