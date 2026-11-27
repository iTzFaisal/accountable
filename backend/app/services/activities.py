"""Activity create, edit, delete and the two timeline shapes (A, BR9, BR10)."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import delete, select, update
from sqlalchemy.engine import Connection

from ..auth import Person
from ..clock import utc_text
from ..db import inserted_id
from ..schema import activities, contacts, deals, stage_changes
from .deals import stage_label
from .people import changed_stamp, created_stamp, join_people, person_ref_columns, person_refs

ACTIVITY_SELECT = select(
    activities,
    contacts.c.name.label("contact_name"),
    deals.c.name.label("deal_name"),
    *person_ref_columns(),
).select_from(
    join_people(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        ),
        activities,
    )
)
WITH_PEOPLE = select(activities, *person_ref_columns()).select_from(
    join_people(activities, activities)
)


def activity_payload(row: Any) -> dict[str, Any]:
    mapping = row._mapping if hasattr(row, "_mapping") else row
    contact_name = mapping.get("contact_name")
    deal_name = mapping.get("deal_name")
    subject = None
    if mapping["contact_id"] is not None:
        subject = {
            "type": "contact",
            "id": mapping["contact_id"],
            "name": contact_name,
        }
    elif mapping["deal_id"] is not None:
        subject = {"type": "deal", "id": mapping["deal_id"], "name": deal_name}
    return {
        "id": mapping["id"],
        "type": mapping["type"],
        "description": mapping["description"],
        "occurred_at": mapping["occurred_at"],
        "follow_up_date": mapping["follow_up_date"],
        "follow_up_done": bool(mapping["follow_up_done"]),
        "subject": subject,
        "created_at": mapping["created_at"],
        "updated_at": mapping["updated_at"],
        **person_refs(mapping),
    }


def fetch_activity(connection: Connection, activity_id: int) -> dict[str, Any]:
    row = connection.execute(ACTIVITY_SELECT.where(activities.c.id == activity_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Activity not found")
    return dict(row._mapping)


def _timestamp(value: Any) -> str:
    return utc_text(value) if isinstance(value, datetime) else str(value)


def _validate_done(follow_up_date: str | None, done: bool) -> None:
    if done and follow_up_date is None:
        raise HTTPException(
            status_code=400,
            detail="Add a follow-up date before marking it done.",
        )


def create_activity(
    connection: Connection,
    parent_type: str,
    parent_id: int,
    payload: dict[str, Any],
    person: Person,
    now: datetime,
) -> dict[str, Any]:
    follow_up_date = payload.get("follow_up_date")
    if hasattr(follow_up_date, "isoformat"):
        follow_up_date = follow_up_date.isoformat()
    done = bool(payload.get("follow_up_done", False))
    _validate_done(follow_up_date, done)
    if follow_up_date is None:
        done = False
    result = connection.execute(
        activities.insert().values(
            type=payload.get("type") or "note",
            description=payload["description"],
            occurred_at=_timestamp(payload["occurred_at"]),
            follow_up_date=follow_up_date,
            follow_up_done=1 if done else 0,
            contact_id=parent_id if parent_type == "contact" else None,
            deal_id=parent_id if parent_type == "deal" else None,
            **created_stamp(connection, person, now),
        )
    )
    return activity_payload(fetch_activity(connection, inserted_id(result)))


def patch_activity(
    connection: Connection,
    activity_id: int,
    updates: dict[str, Any],
    person: Person,
    now: datetime,
) -> dict[str, Any]:
    existing = fetch_activity(connection, activity_id)
    values: dict[str, Any] = {}
    if "type" in updates:
        if updates["type"] is None:
            raise HTTPException(status_code=400, detail="Choose an activity type.")
        values["type"] = updates["type"]
    if "description" in updates:
        if updates["description"] is None:
            raise HTTPException(status_code=400, detail="Enter a description.")
        values["description"] = updates["description"]
    if "occurred_at" in updates:
        if updates["occurred_at"] is None:
            raise HTTPException(status_code=400, detail="Choose when this happened.")
        values["occurred_at"] = _timestamp(updates["occurred_at"])

    follow_up = existing["follow_up_date"]
    if "follow_up_date" in updates:
        raw = updates["follow_up_date"]
        follow_up = raw.isoformat() if hasattr(raw, "isoformat") else raw
        values["follow_up_date"] = follow_up
        if follow_up is None:
            values["follow_up_done"] = 0

    done = bool(existing["follow_up_done"])
    if "follow_up_done" in updates and updates["follow_up_done"] is not None:
        done = bool(updates["follow_up_done"])
        values["follow_up_done"] = 1 if done else 0
    if "follow_up_date" in updates and follow_up is None:
        done = False
        values["follow_up_done"] = 0
    _validate_done(follow_up, done)

    if values:
        values.update(changed_stamp(connection, person, now))
        connection.execute(
            update(activities).where(activities.c.id == activity_id).values(**values)
        )
    return activity_payload(fetch_activity(connection, activity_id))


def delete_activity(connection: Connection, activity_id: int) -> None:
    fetch_activity(connection, activity_id)
    connection.execute(delete(activities).where(activities.c.id == activity_id))


def activity_item(row: Any) -> dict[str, Any]:
    mapping = row._mapping if hasattr(row, "_mapping") else row
    return {
        "kind": "activity",
        "id": mapping["id"],
        "type": mapping["type"],
        "description": mapping["description"],
        "occurred_at": mapping["occurred_at"],
        "follow_up_date": mapping["follow_up_date"],
        "follow_up_done": bool(mapping["follow_up_done"]),
        **person_refs(mapping),
    }


def contact_timeline(connection: Connection, contact_id: int) -> list[dict[str, Any]]:
    rows = connection.execute(
        WITH_PEOPLE.where(activities.c.contact_id == contact_id).order_by(
            activities.c.occurred_at.desc(), activities.c.id.desc()
        )
    ).all()
    return [activity_item(row) for row in rows]


def deal_timeline(connection: Connection, deal_id: int) -> list[dict[str, Any]]:
    activity_rows = connection.execute(
        WITH_PEOPLE.where(activities.c.deal_id == deal_id).order_by(
            activities.c.occurred_at.desc(), activities.c.id.desc()
        )
    ).all()
    change_rows = connection.execute(
        select(stage_changes)
        .where(stage_changes.c.deal_id == deal_id)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
    ).all()

    items: list[dict[str, Any]] = [activity_item(row) for row in activity_rows]
    for row in change_rows:
        items.append(
            {
                "kind": "stage_change",
                "id": row.id,
                "from_stage": row.from_stage,
                "to_stage": row.to_stage,
                "title": (
                    f"Moved from {stage_label(row.from_stage)} to {stage_label(row.to_stage)}"
                ),
                "changed_at": row.changed_at,
            }
        )

    def sort_key(item: dict[str, Any]):
        timestamp = item.get("occurred_at") or item.get("changed_at")
        return (str(timestamp), int(item["id"]))

    items.sort(key=sort_key, reverse=True)
    return items
