"""Deal serialisation, stage presentation and the one set of deal rules.

Every entry point (create, patch, move) funnels through this module so BR2-BR8
cannot drift per screen.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from fastapi import HTTPException
from sqlalchemy import case, func, select, update
from sqlalchemy.engine import Connection

from ..schema import activities, contacts, deals, organizations, stage_changes
from .list_query import paged_envelope, search_clause

STAGE_INFO: list[dict[str, Any]] = [
    {"key": "new", "label": "New", "probability": 10, "is_open": True, "order": 1},
    {
        "key": "qualified",
        "label": "Qualified",
        "probability": 25,
        "is_open": True,
        "order": 2,
    },
    {
        "key": "proposal",
        "label": "Proposal",
        "probability": 50,
        "is_open": True,
        "order": 3,
    },
    {
        "key": "negotiation",
        "label": "Negotiation",
        "probability": 75,
        "is_open": True,
        "order": 4,
    },
    {"key": "won", "label": "Won", "probability": 100, "is_open": False, "order": 5},
    {"key": "lost", "label": "Lost", "probability": 0, "is_open": False, "order": 6},
]

STAGE_BY_KEY = {stage["key"]: stage for stage in STAGE_INFO}
OPEN_STAGES = [stage["key"] for stage in STAGE_INFO if stage["is_open"]]
CLOSED_STAGES = [stage["key"] for stage in STAGE_INFO if not stage["is_open"]]


def stage_label(stage: str) -> str:
    return STAGE_BY_KEY[stage]["label"]


def stage_order(stage: str) -> int:
    return STAGE_BY_KEY[stage]["order"]


def stage_is_open(stage: str) -> bool:
    return bool(STAGE_BY_KEY[stage]["is_open"])


def default_probability(stage: str) -> int:
    return int(STAGE_BY_KEY[stage]["probability"])


def round_half_up(numerator: int, denominator: int = 100) -> int:
    """Round a non-negative integer ratio half up, without floats."""
    return (numerator * 2 + denominator) // (denominator * 2)


def expected_revenue(value_cents: int, probability: int) -> int:
    return round_half_up(value_cents * probability, 100)


def is_late(stage: str, close_date: str, today: date) -> bool:
    return stage_is_open(stage) and close_date < today.isoformat()


def _number(value: Any) -> int:
    return int(value)


def deal_from_row(row: Any, today: date) -> dict[str, Any]:
    mapping = row._mapping if hasattr(row, "_mapping") else row
    stage = mapping["stage"]
    value_cents = _number(mapping["value_cents"])
    probability = _number(mapping["probability"])
    close_date = mapping["close_date"]
    organization_name = mapping.get("organization_name")
    main_contact_name = mapping.get("main_contact_name")
    return {
        "id": mapping["id"],
        "name": mapping["name"],
        "organization": (
            {"id": mapping["organization_id"], "name": organization_name}
            if organization_name is not None
            else None
        ),
        "main_contact": (
            {"id": mapping["main_contact_id"], "name": main_contact_name}
            if main_contact_name is not None
            else None
        ),
        "stage": stage,
        "stage_label": stage_label(stage),
        "value_cents": value_cents,
        "probability": probability,
        "expected_revenue_cents": expected_revenue(value_cents, probability),
        "close_date": close_date,
        "position": _number(mapping["position"]),
        "is_late": is_late(stage, close_date, today),
        "created_at": mapping["created_at"],
        "updated_at": mapping["updated_at"],
    }


DEAL_SELECT = (
    select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("main_contact_name"),
    )
    .select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.main_contact_id == contacts.c.id
        )
    )
)


def fetch_deal(connection: Connection, deal_id: int) -> Any:
    row = connection.execute(DEAL_SELECT.where(deals.c.id == deal_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return row


STAGE_ORDER_CASE = case(
    *[(deals.c.stage == stage["key"], stage["order"]) for stage in STAGE_INFO],
    else_=99,
)


def list_deals(
    connection: Connection,
    q: str | None,
    sort: str | None,
    direction: str | None,
    page: int | None,
    today: date,
) -> dict[str, Any]:
    sort_fields = {
        "name": deals.c.name,
        "organization_name": organizations.c.name,
        "stage": STAGE_ORDER_CASE,
        "value_cents": deals.c.value_cents,
        "probability": deals.c.probability,
        "close_date": deals.c.close_date,
        "main_contact_name": contacts.c.name,
        "created_at": deals.c.created_at,
    }
    statement = DEAL_SELECT
    count_statement = (
        select(func.count())
        .select_from(deals)
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.main_contact_id == contacts.c.id)
    )

    clause = search_clause(
        [deals.c.name, organizations.c.name, contacts.c.name], q
    )
    if clause is not None:
        statement = statement.where(clause)
        count_statement = count_statement.where(clause)

    key = sort if sort in sort_fields else "name"
    order = "desc" if (direction or "").lower() == "desc" else "asc"
    column = sort_fields[key]
    ordering = column.desc() if order == "desc" else column.asc()
    if key in ("organization_name", "main_contact_name"):
        ordering = ordering.nulls_last()
    statement = statement.order_by(ordering, deals.c.id.asc())

    return paged_envelope(
        connection,
        statement,
        count_statement,
        page,
        lambda row: deal_from_row(row, today),
    )



def fetch_deal_row(connection: Connection, deal_id: int) -> dict[str, Any]:
    row = connection.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return dict(row._mapping)


def promote_contact(
    connection: Connection, contact_id: int | None, now: datetime
) -> dict[str, Any] | None:
    """Raise a contact to customer. Never demotes and never repeats needlessly."""
    if contact_id is None:
        return None
    row = connection.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.status).where(
            contacts.c.id == contact_id
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=400, detail="Choose a valid main contact.")
    if row.status == "customer":
        return None
    connection.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", updated_at=now.isoformat(timespec="seconds"))
    )
    return {"id": row.id, "name": row.name}


def _require_organization(connection: Connection, organization_id: int) -> None:
    exists = connection.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if exists is None:
        raise HTTPException(status_code=400, detail="Choose an organization.")


def _require_contact(connection: Connection, contact_id: int | None) -> None:
    if contact_id is None:
        return
    exists = connection.execute(
        select(contacts.c.id).where(contacts.c.id == contact_id)
    ).first()
    if exists is None:
        raise HTTPException(status_code=400, detail="Choose a valid main contact.")


def _stage_ids(
    connection: Connection, stage: str, exclude_id: int | None = None
) -> list[int]:
    statement = select(deals.c.id).where(deals.c.stage == stage)
    if exclude_id is not None:
        statement = statement.where(deals.c.id != exclude_id)
    statement = statement.order_by(deals.c.position.asc(), deals.c.id.asc())
    return [row.id for row in connection.execute(statement).all()]


def _renumber(
    connection: Connection, stage: str, ordered_ids: list[int], now: datetime
) -> None:
    for position, deal_id in enumerate(ordered_ids, start=1):
        connection.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(position=position, updated_at=now.isoformat(timespec="seconds"))
        )


def _insert_stage_change(
    connection: Connection,
    deal_id: int,
    from_stage: str,
    to_stage: str,
    now: datetime,
) -> None:
    connection.execute(
        stage_changes.insert().values(
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            changed_at=now.isoformat(timespec="seconds"),
        )
    )


def create_deal(
    connection: Connection,
    payload: dict[str, Any],
    today: date,
    now: datetime,
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    name = payload["name"]
    organization_id = int(payload["organization_id"])
    main_contact_id = payload.get("main_contact_id")
    stage = payload.get("stage") or "new"
    value_cents = int(payload["value_cents"])
    submitted_probability = payload.get("probability")
    close_date = payload["close_date"]
    if isinstance(close_date, date):
        close_date = close_date.isoformat()

    _require_organization(connection, organization_id)
    _require_contact(connection, main_contact_id)

    probability = (
        int(submitted_probability)
        if submitted_probability is not None
        else default_probability(stage)
    )
    if not stage_is_open(stage):
        close_date = today.isoformat()

    position = len(_stage_ids(connection, stage)) + 1
    timestamp = now.isoformat(timespec="seconds")
    result = connection.execute(
        deals.insert().values(
            name=name,
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            stage=stage,
            value_cents=value_cents,
            probability=probability,
            close_date=close_date,
            position=position,
            created_at=timestamp,
            updated_at=timestamp,
        )
    )
    deal_id = int(result.inserted_primary_key[0])
    promoted = promote_contact(connection, main_contact_id, now) if stage == "won" else None
    return {"id": deal_id}, promoted


def patch_deal(
    connection: Connection,
    deal_id: int,
    updates: dict[str, Any],
    today: date,
    now: datetime,
) -> dict[str, Any] | None:
    old = fetch_deal_row(connection, deal_id)
    values: dict[str, Any] = {}

    if "organization_id" in updates:
        if updates["organization_id"] is None:
            raise HTTPException(status_code=400, detail="Choose an organization.")
        _require_organization(connection, int(updates["organization_id"]))
        values["organization_id"] = int(updates["organization_id"])
    if "main_contact_id" in updates:
        _require_contact(connection, updates["main_contact_id"])
        values["main_contact_id"] = updates["main_contact_id"]
    if "name" in updates and updates["name"] is not None:
        values["name"] = updates["name"]
    if "value_cents" in updates and updates["value_cents"] is not None:
        values["value_cents"] = int(updates["value_cents"])

    new_stage = updates.get("stage") or old["stage"]
    stage_changed = new_stage != old["stage"]
    old_stage = old["stage"]

    if stage_changed:
        values["stage"] = new_stage
        if updates.get("probability") is not None:
            values["probability"] = int(updates["probability"])
        else:
            values["probability"] = default_probability(new_stage)
    elif updates.get("probability") is not None:
        values["probability"] = int(updates["probability"])

    submitted_close = updates.get("close_date")
    if stage_changed and not stage_is_open(new_stage):
        values["close_date"] = today.isoformat()
    elif submitted_close is not None:
        values["close_date"] = (
            submitted_close.isoformat()
            if isinstance(submitted_close, date)
            else submitted_close
        )

    if stage_changed:
        source_ids = _stage_ids(connection, old_stage, exclude_id=deal_id)
        target_ids = _stage_ids(connection, new_stage) + [deal_id]
        values["position"] = len(target_ids)
        timestamp = now.isoformat(timespec="seconds")
        values["updated_at"] = timestamp
        connection.execute(update(deals).where(deals.c.id == deal_id).values(**values))
        _renumber(connection, old_stage, source_ids, now)
        _renumber(connection, new_stage, target_ids, now)
        _insert_stage_change(connection, deal_id, old_stage, new_stage, now)
    else:
        if values:
            values["updated_at"] = now.isoformat(timespec="seconds")
            connection.execute(
                update(deals).where(deals.c.id == deal_id).values(**values)
            )

    promoted = None
    contact_changed = (
        "main_contact_id" in updates
        and updates["main_contact_id"] != old["main_contact_id"]
    )
    if new_stage == "won" and (
        (stage_changed and old_stage != "won")
        or (not stage_changed and old_stage == "won" and contact_changed)
    ):
        promoted = promote_contact(
            connection, updates.get("main_contact_id", old["main_contact_id"]), now
        )
    return promoted


def move_deal(
    connection: Connection,
    deal_id: int,
    stage: str,
    position: int,
    today: date,
    now: datetime,
) -> dict[str, Any] | None:
    old = fetch_deal_row(connection, deal_id)
    old_stage = old["stage"]
    timestamp = now.isoformat(timespec="seconds")

    if stage == old_stage:
        ordered = _stage_ids(connection, stage, exclude_id=deal_id)
        index = max(0, min(int(position), len(ordered)))
        ordered.insert(index, deal_id)
        _renumber(connection, stage, ordered, now)
        connection.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(position=index + 1, updated_at=timestamp)
        )
        return None

    source_ids = _stage_ids(connection, old_stage, exclude_id=deal_id)
    target_ids = _stage_ids(connection, stage)
    index = max(0, min(int(position), len(target_ids)))
    target_ids.insert(index, deal_id)

    values: dict[str, Any] = {
        "stage": stage,
        "probability": default_probability(stage),
        "position": index + 1,
        "updated_at": timestamp,
    }
    if not stage_is_open(stage):
        values["close_date"] = today.isoformat()

    connection.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    _renumber(connection, old_stage, source_ids, now)
    _renumber(connection, stage, target_ids, now)
    _insert_stage_change(connection, deal_id, old_stage, stage, now)

    promoted = None
    if stage == "won" and old_stage != "won":
        promoted = promote_contact(connection, old["main_contact_id"], now)
    return promoted


def delete_deal(connection: Connection, deal_id: int, now: datetime) -> None:
    row = fetch_deal_row(connection, deal_id)
    connection.execute(deals.delete().where(deals.c.id == deal_id))
    remaining = _stage_ids(connection, row["stage"])
    _renumber(connection, row["stage"], remaining, now)


def deal_activity_count(connection: Connection, deal_id: int) -> int:
    from sqlalchemy import func

    return int(
        connection.execute(
            select(func.count()).select_from(activities).where(
                activities.c.deal_id == deal_id
            )
        ).scalar_one()
    )


def upcoming_follow_up(due: str, today: date) -> bool:
    due_date = date.fromisoformat(due)
    return today <= due_date <= today + timedelta(days=7)
