"""Shared search, sort and paging for every section table (BR15, BR16)."""

from __future__ import annotations

import math
from typing import Any

from sqlalchemy import Select, func, or_
from sqlalchemy.engine import Connection

PAGE_SIZE = 20


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_clause(columns, query: str | None):
    """Case-insensitive literal substring across the given columns."""
    if query is None:
        return None
    cleaned = query.strip()
    if not cleaned:
        return None
    pattern = f"%{escape_like(cleaned).lower()}%"
    return or_(*[func.lower(column).like(pattern, escape="\\") for column in columns])


def normalize_sort(sort: str | None, direction: str | None, allowed: dict[str, Any]):
    key = sort if sort in allowed else None
    if key is None:
        key = next(iter(allowed))
    order = "desc" if (direction or "").lower() == "desc" else "asc"
    return key, order


def normalize_page(page: int | None) -> int:
    if page is None or page < 1:
        return 1
    return page


def paged_envelope(
    connection: Connection,
    statement: Select,
    count_statement: Select,
    page: int | None,
    row_mapper,
) -> dict[str, Any]:
    total = connection.execute(count_statement).scalar_one()
    pages = max(1, math.ceil(total / PAGE_SIZE))
    requested = normalize_page(page)
    current = min(requested, pages)
    offset = (current - 1) * PAGE_SIZE
    rows = connection.execute(statement.limit(PAGE_SIZE).offset(offset)).all()
    return {
        "items": [row_mapper(row) for row in rows],
        "page": current,
        "page_size": PAGE_SIZE,
        "total": total,
        "pages": pages,
    }
