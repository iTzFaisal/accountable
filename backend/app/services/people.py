"""People: their names from their emails, their rows, and who added a record (BR19, BR20)."""

from __future__ import annotations

import re
from collections.abc import Mapping
from datetime import datetime
from typing import Any

from sqlalchemy import Table, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.engine import Connection
from sqlalchemy.sql import FromClause

from ..auth import Person
from ..clock import utc_text
from ..schema import SAMPLE_DATA_PERSON_ID, people

SAMPLE_DATA_NAME = "Sample data"
_NAME_SEPARATORS = re.compile(r"[._-]+")

ADDED_BY = people.alias("added_by_person")
CHANGED_BY = people.alias("changed_by_person")


def _name_parts(email: str) -> list[str]:
    local = email.split("@", 1)[0].split("+", 1)[0]
    return [part for part in _NAME_SEPARATORS.split(local) if part]


def display_name(person_id: str, email: str | None) -> str:
    """``priya.shah@…`` reads as "Priya Shah"; with nothing usable, the whole email."""
    if person_id == SAMPLE_DATA_PERSON_ID:
        return SAMPLE_DATA_NAME
    if not email:
        return person_id
    parts = _name_parts(email)
    if not parts:
        return email
    return " ".join(part[:1].upper() + part[1:].lower() for part in parts)


def initials(person_id: str, email: str | None) -> str:
    """The first letters of the first and last parts of the name, or one letter."""
    if person_id == SAMPLE_DATA_PERSON_ID:
        return "SD"
    parts = _name_parts(email or "")
    if not parts:
        text = email or person_id
        letters = [character for character in text if character.isalnum()]
        return (letters[0] if letters else text[:1]).upper()
    if len(parts) == 1:
        return parts[0][:1].upper()
    return (parts[0][:1] + parts[-1][:1]).upper()


def _insert_if_absent(connection: Connection, person: Person):
    dialect = postgresql if connection.dialect.name == "postgresql" else sqlite
    return (
        dialect.insert(people)
        .values(id=person.id, email=person.email)
        .on_conflict_do_nothing(index_elements=["id"])
    )


def ensure_person(connection: Connection, person: Person) -> None:
    """Add the person's row on their first save, and keep its email in step with the token."""
    connection.execute(_insert_if_absent(connection, person))
    connection.execute(
        update(people)
        .where(people.c.id == person.id, people.c.email.is_distinct_from(person.email))
        .values(email=person.email)
    )


def changed_stamp(connection: Connection, person: Person, now: datetime) -> dict[str, str]:
    """The columns any change sets together (BR19)."""
    ensure_person(connection, person)
    return {"changed_by_id": person.id, "updated_at": utc_text(now)}


def created_stamp(connection: Connection, person: Person, now: datetime) -> dict[str, str]:
    """The columns a new record starts with: added and last changed by this person, now."""
    stamp = changed_stamp(connection, person, now)
    return {**stamp, "added_by_id": person.id, "created_at": stamp["updated_at"]}


def person_ref_columns() -> list[Any]:
    """The emails ``join_people`` brings in, behind ``added_by`` and ``changed_by``."""
    return [
        ADDED_BY.c.email.label("added_by_email"),
        CHANGED_BY.c.email.label("changed_by_email"),
    ]


def join_people(source: FromClause, table: Table) -> FromClause:
    return source.outerjoin(ADDED_BY, table.c.added_by_id == ADDED_BY.c.id).outerjoin(
        CHANGED_BY, table.c.changed_by_id == CHANGED_BY.c.id
    )


def person_ref(person_id: str | None, email: str | None) -> dict[str, str] | None:
    """``{"id", "name"}``, never the email, so nobody else's address reaches the browser."""
    if person_id is None:
        return None
    return {"id": person_id, "name": display_name(person_id, email)}


def person_refs(mapping: Mapping[str, Any]) -> dict[str, dict[str, str] | None]:
    return {
        "added_by": person_ref(mapping.get("added_by_id"), mapping.get("added_by_email")),
        "changed_by": person_ref(mapping.get("changed_by_id"), mapping.get("changed_by_email")),
    }


def me(person: Person) -> dict[str, str]:
    return {
        "id": person.id,
        "email": person.email,
        "name": display_name(person.id, person.email),
        "initials": initials(person.id, person.email),
    }


def stored_email(connection: Connection, person_id: str) -> str | None:
    return connection.execute(select(people.c.email).where(people.c.id == person_id)).scalar()
