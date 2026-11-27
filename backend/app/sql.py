"""Dialect helpers so every query behaves the same on SQLite and Postgres (BR15, BR22).

SQLite's own ``lower`` only folds ASCII, so each SQLite connection registers
``unicode_lower`` (see ``db.py``) and queries call it through ``unicode_lower``
here. Postgres sorts text by its locale unless asked for the ``C`` collation,
which matches SQLite's binary order.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.engine import Connection
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.expression import FunctionElement
from sqlalchemy.types import Text

# Any 64-bit number works; this one names the board's positions.
BOARD_LOCK_KEY = 2026_11_25_01


class unicode_lower(FunctionElement):
    """Lower-case text the way Python does, on both databases."""

    type = Text()
    inherit_cache = True


@compiles(unicode_lower)
def _unicode_lower_default(element: unicode_lower, compiler: Any, **kw: Any) -> str:
    return f"unicode_lower({compiler.process(element.clauses, **kw)})"


@compiles(unicode_lower, "postgresql")
def _unicode_lower_postgres(element: unicode_lower, compiler: Any, **kw: Any) -> str:
    return f"lower({compiler.process(element.clauses, **kw)})"


class binary_order(FunctionElement):
    """Text in binary order: SQLite's default, and Postgres's ``C`` collation."""

    type = Text()
    inherit_cache = True


@compiles(binary_order)
def _binary_order_default(element: binary_order, compiler: Any, **kw: Any) -> str:
    return compiler.process(element.clauses, **kw)


@compiles(binary_order, "postgresql")
def _binary_order_postgres(element: binary_order, compiler: Any, **kw: Any) -> str:
    return f'({compiler.process(element.clauses, **kw)}) COLLATE "C"'


def board_lock_statement():
    """Postgres's transaction-scoped advisory lock on the board."""
    return select(func.pg_advisory_xact_lock(BOARD_LOCK_KEY))


def board_lock(connection: Connection) -> None:
    """Make changes that renumber positions run one at a time (BR22).

    SQLite already serialises writers, so it needs nothing.
    """
    if connection.dialect.name == "postgresql":
        connection.execute(board_lock_statement())


def python_lower(value: str | None) -> str | None:
    """The function SQLite connections register as ``unicode_lower``."""
    return value.lower() if isinstance(value, str) else value
