"""Search all records from the top bar: names only, at most 5 per group (BR21, SR1-SR5)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Select, Table, case, select
from sqlalchemy.engine import Connection

from ..schema import contacts, deals, organizations
from ..sql import binary_order, unicode_lower
from .deals import stage_label
from .list_query import cleaned_query, text_match

GROUP_SIZE = 5


def _empty_group() -> dict[str, Any]:
    return {"items": [], "has_more": False}


def ranked(statement: Select, table: Table, query: str) -> Select:
    """Names that start with the text first, then lower-cased binary order, then id.

    One row more than a group shows tells whether it has more.
    """
    name = table.c.name
    starts_first = case((text_match(name, query, prefix_only=True), 0), else_=1)
    return (
        statement.where(text_match(name, query))
        .order_by(starts_first, binary_order(unicode_lower(name)), table.c.id)
        .limit(GROUP_SIZE + 1)
    )


def organization_search(query: str) -> Select:
    statement = select(organizations.c.id, organizations.c.name, organizations.c.industry)
    return ranked(statement, organizations, query)


def contact_search(query: str) -> Select:
    statement = select(
        contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")
    ).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    return ranked(statement, contacts, query)


def deal_search(query: str) -> Select:
    statement = select(
        deals.c.id,
        deals.c.name,
        deals.c.stage,
        organizations.c.name.label("organization_name"),
    ).select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))
    return ranked(statement, deals, query)


def _deal_detail(row: Any) -> str:
    return f"{row.organization_name} · {stage_label(row.stage)}"


def _group(connection: Connection, statement: Select, detail) -> dict[str, Any]:
    rows = connection.execute(statement).all()
    return {
        "items": [
            {"id": row.id, "name": row.name, "detail": detail(row)} for row in rows[:GROUP_SIZE]
        ],
        "has_more": len(rows) > GROUP_SIZE,
    }


def search_all(connection: Connection, q: str | None) -> dict[str, Any]:
    query = cleaned_query(q)
    if query is None:
        return {
            "organizations": _empty_group(),
            "contacts": _empty_group(),
            "deals": _empty_group(),
        }
    return {
        "organizations": _group(connection, organization_search(query), lambda row: row.industry),
        "contacts": _group(connection, contact_search(query), lambda row: row.organization_name),
        "deals": _group(connection, deal_search(query), _deal_detail),
    }
