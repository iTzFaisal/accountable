"""Contact listing, detail, timeline, deletion and unlinking (C, BR12)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.engine import Connection

from ..auth import Person
from ..db import inserted_id
from ..schema import activities, contacts, deals, organizations
from .deals import DEAL_SELECT, deal_from_row
from .list_query import paged_envelope, search_clause, sorted_by
from .people import changed_stamp, created_stamp, join_people, person_ref_columns, person_refs

TEXT_SORTS = {"name", "organization_name", "job_title", "email", "phone"}

SORT_FIELDS = {
    "name": contacts.c.name,
    "organization_name": organizations.c.name,
    "job_title": contacts.c.job_title,
    "email": contacts.c.email,
    "phone": contacts.c.phone,
    "status": contacts.c.status,
    "created_at": contacts.c.created_at,
}


def contact_payload(row: Any) -> dict[str, Any]:
    mapping = row._mapping if hasattr(row, "_mapping") else row
    organization_name = mapping.get("organization_name")
    return {
        "id": mapping["id"],
        "name": mapping["name"],
        "email": mapping["email"],
        "phone": mapping["phone"],
        "job_title": mapping["job_title"],
        "organization": (
            {"id": mapping["organization_id"], "name": organization_name}
            if organization_name is not None
            else None
        ),
        "status": mapping["status"],
        "created_at": mapping["created_at"],
        "updated_at": mapping["updated_at"],
        **person_refs(mapping),
    }


CONTACT_SELECT = select(
    contacts, organizations.c.name.label("organization_name"), *person_ref_columns()
).select_from(
    join_people(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id),
        contacts,
    )
)


def list_contacts(
    connection: Connection,
    q: str | None,
    status: str | None,
    sort: str | None,
    direction: str | None,
    page: int | None,
) -> dict[str, Any]:
    statement = CONTACT_SELECT
    count_statement = (
        select(func.count())
        .select_from(contacts)
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )

    clause = search_clause(
        [
            contacts.c.name,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            organizations.c.name,
        ],
        q,
    )
    if clause is not None:
        statement = statement.where(clause)
        count_statement = count_statement.where(clause)
    if status in ("lead", "qualified", "customer"):
        statement = statement.where(contacts.c.status == status)
        count_statement = count_statement.where(contacts.c.status == status)

    key = sort if sort in SORT_FIELDS else "name"
    order = "desc" if (direction or "").lower() == "desc" else "asc"
    column = SORT_FIELDS[key]
    ordering = sorted_by(
        column,
        order,
        is_text=key in TEXT_SORTS,
        nulls_last=key in ("organization_name", "job_title", "email", "phone"),
    )
    statement = statement.order_by(ordering, contacts.c.id.asc())

    return paged_envelope(connection, statement, count_statement, page, contact_payload)


def fetch_contact(connection: Connection, contact_id: int) -> dict[str, Any]:
    row = connection.execute(CONTACT_SELECT.where(contacts.c.id == contact_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Contact not found")
    return dict(row._mapping)


def contact_detail(connection: Connection, contact_id: int, today: date) -> dict[str, Any]:
    from .activities import contact_timeline

    row = fetch_contact(connection, contact_id)
    deal_rows = connection.execute(
        DEAL_SELECT.where(deals.c.main_contact_id == contact_id).order_by(
            deals.c.close_date.desc(), deals.c.id.asc()
        )
    ).all()
    payload = contact_payload(row)
    payload["deals_led"] = [deal_from_row(deal, today) for deal in deal_rows]
    payload["timeline"] = contact_timeline(connection, contact_id)
    return payload


def _require_organization(connection: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    exists = connection.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if exists is None:
        raise HTTPException(status_code=400, detail="Choose a valid organization.")


def create_contact(
    connection: Connection, payload: dict[str, Any], person: Person, now: datetime
) -> dict[str, Any]:
    _require_organization(connection, payload.get("organization_id"))
    result = connection.execute(
        contacts.insert().values(
            name=payload["name"],
            email=payload.get("email"),
            phone=payload.get("phone"),
            job_title=payload.get("job_title"),
            organization_id=payload.get("organization_id"),
            status=payload.get("status") or "lead",
            **created_stamp(connection, person, now),
        )
    )
    return contact_payload(fetch_contact(connection, inserted_id(result)))


def patch_contact(
    connection: Connection,
    contact_id: int,
    updates: dict[str, Any],
    person: Person,
    now: datetime,
) -> dict[str, Any]:
    fetch_contact(connection, contact_id)
    if "organization_id" in updates:
        _require_organization(connection, updates["organization_id"])
    if "status" in updates and updates["status"] is None:
        raise HTTPException(status_code=400, detail="Choose a contact status.")
    if not updates:
        return contact_payload(fetch_contact(connection, contact_id))
    values = {**updates, **changed_stamp(connection, person, now)}
    connection.execute(update(contacts).where(contacts.c.id == contact_id).values(**values))
    return contact_payload(fetch_contact(connection, contact_id))


def contact_deletion_preview(connection: Connection, contact_id: int) -> dict[str, Any]:
    contact = fetch_contact(connection, contact_id)
    activity_count = connection.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    unlinked = connection.execute(
        select(deals.c.id, deals.c.name)
        .where(deals.c.main_contact_id == contact_id)
        .order_by(sorted_by(deals.c.name, "asc", is_text=True), deals.c.id.asc())
    ).all()
    return {
        "contact": {"id": contact["id"], "name": contact["name"]},
        "activities": int(activity_count),
        "unlinked_deals": [{"id": row.id, "name": row.name} for row in unlinked],
    }


def delete_contact(connection: Connection, contact_id: int) -> None:
    fetch_contact(connection, contact_id)
    # Activities cascade; deals keep their row and SET NULL the main contact.
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))
