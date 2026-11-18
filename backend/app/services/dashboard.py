"""Dashboard figures, 12 months, funnel, follow-ups and recent events (D, BR8/9)."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.engine import Connection

from ..schema import activities, contacts, deals, stage_changes
from .deals import (
    OPEN_STAGES,
    STAGE_INFO,
    expected_revenue,
    stage_label,
    stage_order,
)


def _add_months(first_of_month: date, months: int) -> date:
    index = first_of_month.month - 1 + months
    year = first_of_month.year + index // 12
    month = index % 12 + 1
    return first_of_month.replace(year=year, month=month, day=1)


def dashboard(connection: Connection, today: date) -> dict[str, Any]:
    month_start = today.replace(day=1)
    month_end = _add_months(month_start, 1)

    won_rows = connection.execute(
        select(deals.c.close_date, deals.c.value_cents).where(
            deals.c.stage == "won",
            deals.c.close_date >= month_start.isoformat(),
            deals.c.close_date < month_end.isoformat(),
        )
    ).all()
    revenue_this_month = sum(int(row.value_cents) for row in won_rows)
    deals_this_month = len(won_rows)

    open_rows = connection.execute(
        select(
            deals.c.stage,
            deals.c.value_cents,
            deals.c.probability,
        ).where(deals.c.stage.in_(OPEN_STAGES))
    ).all()
    open_value = sum(int(row.value_cents) for row in open_rows)
    expected_total = sum(
        expected_revenue(int(row.value_cents), int(row.probability))
        for row in open_rows
    )

    kpis = {
        "revenue_won_this_month_cents": revenue_this_month,
        "deals_won_this_month": deals_this_month,
        "open_pipeline_cents": open_value,
        "expected_revenue_cents": expected_total,
    }

    # Twelve calendar months, oldest first, zeros included.
    first_month = _add_months(month_start, -11)
    month_keys = [_add_months(first_month, offset) for offset in range(12)]
    buckets = {key.strftime("%Y-%m"): {"deals": 0, "revenue": 0} for key in month_keys}
    window_rows = connection.execute(
        select(deals.c.close_date, deals.c.value_cents).where(
            deals.c.stage == "won",
            deals.c.close_date >= first_month.isoformat(),
            deals.c.close_date < month_end.isoformat(),
        )
    ).all()
    for row in window_rows:
        key = str(row.close_date)[:7]
        if key in buckets:
            buckets[key]["deals"] += 1
            buckets[key]["revenue"] += int(row.value_cents)

    months = [
        {
            "month": key.strftime("%Y-%m"),
            "label": key.strftime("%b"),
            "deals_won": buckets[key.strftime("%Y-%m")]["deals"],
            "revenue_cents": buckets[key.strftime("%Y-%m")]["revenue"],
        }
        for key in month_keys
    ]

    # Cumulative open funnel: an open deal counts at its stage and every earlier one.
    funnel = []
    for stage in STAGE_INFO:
        if not stage["is_open"]:
            continue
        at_or_past = [
            row
            for row in open_rows
            if stage_order(row.stage) >= stage_order(stage["key"])
        ]
        funnel.append(
            {
                "stage": stage["key"],
                "label": stage["label"],
                "deal_count": len(at_or_past),
                "value_cents": sum(int(row.value_cents) for row in at_or_past),
            }
        )

    follow_rows = connection.execute(
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_done == 0,
            activities.c.follow_up_date <= (today + timedelta(days=7)).isoformat(),
        )
        .order_by(activities.c.follow_up_date.asc(), activities.c.id.asc())
    ).all()

    overdue: list[dict[str, Any]] = []
    upcoming: list[dict[str, Any]] = []
    for row in follow_rows:
        due = row.follow_up_date
        subject = (
            {"type": "contact", "id": row.contact_id, "name": row.contact_name}
            if row.contact_id is not None
            else {"type": "deal", "id": row.deal_id, "name": row.deal_name}
        )
        item = {
            "id": row.id,
            "type": row.type,
            "description": row.description,
            "due_date": due,
            "subject": subject,
        }
        if due < today.isoformat():
            overdue.append(item)
        elif due <= (today + timedelta(days=7)).isoformat():
            upcoming.append(item)

    # Latest 8 events across activities and stage changes.
    recent: list[dict[str, Any]] = []
    activity_rows = connection.execute(
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
    ).all()
    for row in activity_rows:
        subject = (
            {"type": "contact", "id": row.contact_id, "name": row.contact_name}
            if row.contact_id is not None
            else {"type": "deal", "id": row.deal_id, "name": row.deal_name}
        )
        recent.append(
            {
                "kind": "activity",
                "id": row.id,
                "type": row.type,
                "description": row.description,
                "occurred_at": row.occurred_at,
                "subject": subject,
            }
        )
    change_rows = connection.execute(
        select(stage_changes, deals.c.name.label("deal_name"))
        .join(deals, stage_changes.c.deal_id == deals.c.id)
    ).all()
    for row in change_rows:
        recent.append(
            {
                "kind": "stage_change",
                "id": row.id,
                "from_stage": row.from_stage,
                "to_stage": row.to_stage,
                "title": (
                    f"Moved from {stage_label(row.from_stage)} "
                    f"to {stage_label(row.to_stage)}"
                ),
                "changed_at": row.changed_at,
                "subject": {"type": "deal", "id": row.deal_id, "name": row.deal_name},
            }
        )

    def event_key(item: dict[str, Any]):
        timestamp = item.get("occurred_at") or item.get("changed_at")
        return (str(timestamp), int(item["id"]))

    recent.sort(key=event_key, reverse=True)

    return {
        "today": today.isoformat(),
        "kpis": kpis,
        "months": months,
        "funnel": funnel,
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent": recent[:8],
    }
