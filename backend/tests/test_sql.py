"""The dialect helpers give the same answers on SQLite and Postgres (BR15, BR22)."""

from __future__ import annotations

import pytest
from app.schema import organizations
from app.sql import BOARD_LOCK_KEY, binary_order, board_lock_statement, unicode_lower
from sqlalchemy import column, literal, select, table
from sqlalchemy.dialects import postgresql, sqlite

ACCENTED = ["MÜLLER", "Ærø", "ÉCOLE", "İstanbul", "ΣΊΣΥΦΟΣ", "plain", "ÅNGSTRÖM"]
names = table("organizations", column("name"))


@pytest.mark.parametrize("text", ACCENTED)
def test_unicode_lower_on_sqlite_matches_python(engine, text):
    with engine.connect() as connection:
        assert connection.execute(select(unicode_lower(literal(text)))).scalar() == text.lower()


def test_unicode_lower_keeps_null(engine):
    with engine.connect() as connection:
        assert connection.execute(select(unicode_lower(literal(None)))).scalar() is None


def _compiled(statement, dialect) -> str:
    return str(statement.compile(dialect=dialect, compile_kwargs={"literal_binds": True}))


def test_postgres_lower_cases_with_lower_and_sorts_with_the_c_collation():
    statement = select(unicode_lower(names.c.name)).order_by(binary_order(names.c.name))
    sql = _compiled(statement, postgresql.dialect())
    assert "lower(organizations.name)" in sql
    assert 'ORDER BY (organizations.name) COLLATE "C"' in sql


def test_sqlite_uses_its_own_function_and_its_default_binary_order():
    statement = select(unicode_lower(names.c.name)).order_by(binary_order(names.c.name))
    sql = _compiled(statement, sqlite.dialect())
    assert "unicode_lower(organizations.name)" in sql
    assert "COLLATE" not in sql


def test_the_board_lock_is_a_transaction_advisory_lock_on_postgres():
    sql = _compiled(board_lock_statement(), postgresql.dialect())
    assert sql == f"SELECT pg_advisory_xact_lock({BOARD_LOCK_KEY}) AS pg_advisory_xact_lock_1"


def test_binary_order_puts_capitals_before_lower_case_and_accents_last(engine, factory):
    words = ["b", "B", "a", "Z", "é", "e"]
    for word in words:
        factory.org(word)
    with engine.connect() as connection:
        ordered = connection.execute(
            select(organizations.c.name).order_by(binary_order(organizations.c.name))
        ).scalars()
        assert list(ordered) == ["B", "Z", "a", "b", "e", "é"]
