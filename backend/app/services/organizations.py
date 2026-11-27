"""Organization counts, detail, deletion preview and cascade (O, BR11)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.engine import Connection

from ..auth import Person
from ..db import inserted_id
from ..schema import activities, contacts, deals, organizations
from .deals import DEAL_SELECT, deal_from_row
from .list_query import paged_envelope, search_clause, sorted_by
from .people import changed_stamp, created_stamp, join_people, person_ref_columns, person_refs

TEXT_SORTS = {"name", "industry", "website"}
SORT_FIELDS: dict[str, Any] = {
    "name": organizations.c.name,
    "industry": organizations.c.industry,
    "website": organizations.c.website,
    "contact_count": "contact_count",
    "deal_count": "deal_count",
    "created_at": organizations.c.created_at,
}


def _counts_subqueries():
    contact_count = (
        select(func.count())
        .select_from(contacts)
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
        .label("contact_count")
    )
    deal_count = (
        select(func.count())
        .select_from(deals)
        .where(deals.c.organization_id == organizations.c.id)
        .scalar_subquery()
        .label("deal_count")
    )
    return contact_count, deal_count


def organization_payload(row: Any) -> dict[str, Any]:
    mapping = row._mapping if hasattr(row, "_mapping") else row
    return {
        "id": mapping["id"],
        "name": mapping["name"],
        "website": mapping["website"],
        "industry": mapping["industry"],
        "notes": mapping["notes"],
        "created_at": mapping["created_at"],
        "updated_at": mapping["updated_at"],
        **person_refs(mapping),
    }


ORGANIZATION_SELECT = select(organizations, *person_ref_columns()).select_from(
    join_people(organizations, organizations)
)


def list_organizations(
    connection: Connection,
    q: str | None,
    sort: str | None,
    direction: str | None,
    page: int | None,
) -> dict[str, Any]:
    contact_count, deal_count = _counts_subqueries()
    statement = ORGANIZATION_SELECT.add_columns(contact_count, deal_count)
    count_statement = select(func.count()).select_from(organizations)

    clause = search_clause(
        [organizations.c.name, organizations.c.industry, organizations.c.website], q
    )
    if clause is not None:
        statement = statement.where(clause)
        count_statement = count_statement.where(clause)

    key = sort if sort in SORT_FIELDS else "name"
    order = "desc" if (direction or "").lower() == "desc" else "asc"
    if SORT_FIELDS[key] == "contact_count":
        column = contact_count
    elif SORT_FIELDS[key] == "deal_count":
        column = deal_count
    else:
        column = SORT_FIELDS[key]
    ordering = sorted_by(
        column, order, is_text=key in TEXT_SORTS, nulls_last=key in ("industry", "website")
    )
    statement = statement.order_by(ordering, organizations.c.id.asc())

    def mapper(row):
        payload = organization_payload(row)
        payload["contact_count"] = int(row.contact_count)
        payload["deal_count"] = int(row.deal_count)
        return payload

    return paged_envelope(connection, statement, count_statement, page, mapper)


def fetch_organization(connection: Connection, organization_id: int) -> dict[str, Any]:
    row = connection.execute(
        ORGANIZATION_SELECT.where(organizations.c.id == organization_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Organization not found")
    return dict(row._mapping)


def organization_detail(
    connection: Connection, organization_id: int, today: date
) -> dict[str, Any]:
    organization = fetch_organization(connection, organization_id)
    contact_rows = connection.execute(
        select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.job_title,
            contacts.c.email,
            contacts.c.status,
        )
        .where(contacts.c.organization_id == organization_id)
        .order_by(sorted_by(contacts.c.name, "asc", is_text=True), contacts.c.id.asc())
    ).all()
    deal_rows = connection.execute(
        DEAL_SELECT.where(deals.c.organization_id == organization_id).order_by(
            deals.c.close_date.desc(), deals.c.id.asc()
        )
    ).all()
    payload = organization_payload(organization)
    payload["contacts"] = [
        {
            "id": row.id,
            "name": row.name,
            "job_title": row.job_title,
            "email": row.email,
            "status": row.status,
        }
        for row in contact_rows
    ]
    payload["deals"] = [deal_from_row(row, today) for row in deal_rows]
    return payload


def create_organization(
    connection: Connection, payload: dict[str, Any], person: Person, now: datetime
) -> dict[str, Any]:
    result = connection.execute(
        organizations.insert().values(
            name=payload["name"],
            website=payload.get("website"),
            industry=payload.get("industry"),
            notes=payload.get("notes"),
            **created_stamp(connection, person, now),
        )
    )
    return organization_payload(fetch_organization(connection, inserted_id(result)))


def patch_organization(
    connection: Connection,
    organization_id: int,
    updates: dict[str, Any],
    person: Person,
    now: datetime,
) -> dict[str, Any]:
    fetch_organization(connection, organization_id)
    values = {key: updates[key] for key in updates}
    if not values:
        return organization_payload(fetch_organization(connection, organization_id))
    values.update(changed_stamp(connection, person, now))
    connection.execute(
        update(organizations).where(organizations.c.id == organization_id).values(**values)
    )
    return organization_payload(fetch_organization(connection, organization_id))


def _deletion_scope(organization_id: int):
    contact_ids = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    deal_ids = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return contact_ids, deal_ids


def organization_deletion_preview(connection: Connection, organization_id: int) -> dict[str, Any]:
    organization = fetch_organization(connection, organization_id)
    contact_ids, deal_ids = _deletion_scope(organization_id)
    contact_count = connection.execute(
        select(func.count())
        .select_from(contacts)
        .where(contacts.c.organization_id == organization_id)
    ).scalar_one()
    deal_count = connection.execute(
        select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
    ).scalar_one()
    activity_count = connection.execute(
        select(func.count())
        .select_from(activities)
        .where(
            or_(
                activities.c.contact_id.in_(contact_ids),
                activities.c.deal_id.in_(deal_ids),
            )
        )
    ).scalar_one()
    unlinked = connection.execute(
        select(deals.c.id, deals.c.name)
        .where(
            deals.c.organization_id != organization_id,
            deals.c.main_contact_id.in_(contact_ids),
        )
        .order_by(sorted_by(deals.c.name, "asc", is_text=True), deals.c.id.asc())
    ).all()
    return {
        "organization": {"id": organization["id"], "name": organization["name"]},
        "contacts": int(contact_count),
        "deals": int(deal_count),
        "activities": int(activity_count),
        "unlinked_deals": [{"id": row.id, "name": row.name} for row in unlinked],
    }


def delete_organization(connection: Connection, organization_id: int) -> None:
    fetch_organization(connection, organization_id)
    # Foreign keys cascade contacts, deals, activities and stage changes, and
    # SET NULL the main contact on deals at other organizations.
    connection.execute(delete(organizations).where(organizations.c.id == organization_id))
