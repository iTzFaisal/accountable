"""Engines, migrations at start-up, the local reset and the per-request connection."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime
from pathlib import Path
from typing import Annotated, Any

from alembic import command
from alembic.config import Config
from fastapi import Depends, Request
from sqlalchemy import Engine, MetaData, create_engine, event, func, inspect, select
from sqlalchemy.engine import Connection, CursorResult, make_url

from .schema import metadata
from .sql import python_lower

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"
BASELINE_REVISION = "0001_baseline"
# Any 64-bit number works; this one names the migrations.
MIGRATION_LOCK_KEY = 2026_11_25_02
POOL_SIZE = 5
# TLS at least; a stricter mode someone set in DATABASE_URL is kept.
STRICT_SSL_MODES = ("require", "verify-ca", "verify-full")


class NotLocalDatabase(RuntimeError):
    """The seed command only ever resets the local SQLite database (G4)."""


def create_sqlite_engine(path: str | Path) -> Engine:
    """Open (or create) a SQLite file with foreign keys and Unicode lower-casing."""
    db_path = Path(path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _configure(dbapi_connection, _record) -> None:  # type: ignore[no-untyped-def]
        dbapi_connection.create_function("unicode_lower", 1, python_lower, deterministic=True)
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def postgres_driver_url(database_url: str) -> str:
    """Supabase gives ``postgresql://`` or ``postgres://``; SQLAlchemy needs the driver named."""
    scheme, _, rest = database_url.partition("://")
    if scheme not in ("postgres", "postgresql"):
        raise ValueError("Not a Postgres address")
    return f"postgresql+psycopg://{rest}"


def create_postgres_engine(database_url: str) -> Engine:
    """Postgres over TLS, with a small checked pool for the free plan's limits."""
    url = make_url(postgres_driver_url(database_url))
    if url.query.get("sslmode") not in STRICT_SSL_MODES:
        url = url.update_query_dict({"sslmode": "require"})
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=POOL_SIZE,
        max_overflow=0,
    )


def _alembic_config(connection: Connection) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    config.attributes["connection"] = connection
    return config


def _lock_migrations(connection: Connection) -> None:
    """Overlapping starts on Postgres migrate one at a time; the lock ends with the transaction."""
    if connection.dialect.name == "postgresql":
        connection.execute(select(func.pg_advisory_xact_lock(MIGRATION_LOCK_KEY)))


def migrate(connection: Connection) -> bool:
    """Bring the schema up to date. Returns whether ``organizations`` already existed.

    A database made before migrations existed has the tables but no
    ``alembic_version``, so it is stamped at the baseline before upgrading.
    """
    tables = set(inspect(connection).get_table_names())
    existed = "organizations" in tables
    config = _alembic_config(connection)
    if existed and "alembic_version" not in tables:
        command.stamp(config, BASELINE_REVISION)
    command.upgrade(config, "head")
    return existed


def initialize_database(engine: Engine, now: datetime) -> dict[str, int] | None:
    """Migrate, then seed only a brand-new database, all in one transaction (H3, S3).

    Returns the seed counts when seeding happened. A failed migration raises,
    which stops the start.
    """
    from .seed import seed_connection

    with engine.begin() as connection:
        _lock_migrations(connection)
        if migrate(connection):
            return None
        return seed_connection(connection, now)


def _drop_everything(connection: Connection) -> None:
    existing = MetaData()
    existing.reflect(connection)
    existing.drop_all(connection)


def reset_local_database(engine: Engine, now: datetime) -> dict[str, int]:
    """Drop every table, migration history included, migrate and seed (G4)."""
    if engine.dialect.name != "sqlite":
        raise NotLocalDatabase("The seed command only resets the local SQLite database.")
    from .seed import seed_connection

    with engine.begin() as connection:
        _drop_everything(connection)
        migrate(connection)
        return seed_connection(connection, now)


def create_schema(engine: Engine) -> None:
    """The schema straight from ``metadata``, for fast unit tests."""
    metadata.create_all(engine)


def connection_dependency(request: Request) -> Iterator[Connection]:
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
