"""Databases in the shapes older versions of Accountable left behind."""

from __future__ import annotations

from pathlib import Path

from alembic import command
from app.db import BASELINE_REVISION, _alembic_config, create_sqlite_engine
from sqlalchemy import Engine, MetaData, Table


def make_pre_sign_in_database(path: Path) -> Engine:
    """A database as the code before sign-in made it: today's baseline, no migration history."""
    engine = create_sqlite_engine(path)
    with engine.begin() as connection:
        command.upgrade(_alembic_config(connection), BASELINE_REVISION)
        Table("alembic_version", MetaData(), autoload_with=connection).drop(connection)
    return engine
