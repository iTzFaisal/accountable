"""Shared search, sort and paging for every section table (BR15, BR16).

Matching lower-cases through ``sql.unicode_lower`` and sorting goes through
``sql.binary_order``, so both give the same answer on SQLite and Postgres.
"""

from __future__ import annotations

import math
from typing import Any

from sqlalchemy import Select, or_
from sqlalchemy.engine import Connection

from ..sql import binary_order, unicode_lower

PAGE_SIZE = 20


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def cleaned_query(query: str | None) -> str | None:
    """The search text, trimmed; None when there is nothing to search for."""
    cleaned = (query or "").strip()
    return cleaned or None


def text_match(column, query: str, prefix_only: bool = False):
    """``column`` contains ``query`` (or starts with it), literally and ignoring case."""
    escaped = escape_like(query.lower())
    pattern = f"{escaped}%" if prefix_only else f"%{escaped}%"
    return unicode_lower(column).like(pattern, escape="\\")


def search_clause(columns, query: str | None):
    """Case-insensitive literal substring across the given columns."""
    cleaned = cleaned_query(query)
    if cleaned is None:
        return None
    return or_(*[text_match(column, cleaned) for column in columns])


def sorted_by(column, direction: str, is_text: bool = False, nulls_last: bool = False):
    """One ORDER BY term; text in binary order so both databases agree."""
    expression = binary_order(column) if is_text else column
    ordering = expression.desc() if direction == "desc" else expression.asc()
    return ordering.nulls_last() if nulls_last else ordering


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
