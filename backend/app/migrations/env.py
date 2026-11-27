"""Alembic's entry point. ``db.py`` hands it the connection to migrate on.

Offline mode renders the Postgres script without a database, which the tests
use to check what the migrations would run there.
"""

from __future__ import annotations

from alembic import context


def run_offline() -> None:
    context.configure(
        dialect_name=context.config.attributes.get("dialect_name", "postgresql"),
        literal_binds=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_online() -> None:
    context.configure(connection=context.config.attributes["connection"])
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    run_offline()
else:
    run_online()
