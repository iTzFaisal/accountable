"""Six pipeline columns, their cards and the board totals (P1, P3)."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.engine import Connection

from ..schema import deals
from .deals import (
    DEAL_SELECT,
    OPEN_STAGES,
    STAGE_INFO,
    deal_from_row,
)


def pipeline(connection: Connection, today: date) -> dict[str, Any]:
    totals = {"open_value_cents": 0, "open_expected_cents": 0, "open_deals": 0}
    columns: list[dict[str, Any]] = []

    for stage in STAGE_INFO:
        rows = connection.execute(
            DEAL_SELECT.where(deals.c.stage == stage["key"]).order_by(
                deals.c.position.asc(), deals.c.id.asc()
            )
        ).all()
        cards = [deal_from_row(row, today) for row in rows]
        value_cents = sum(card["value_cents"] for card in cards)
        expected_cents = sum(card["expected_revenue_cents"] for card in cards)
        columns.append(
            {
                "stage": stage["key"],
                "label": stage["label"],
                "is_open": stage["is_open"],
                "deal_count": len(cards),
                "value_cents": value_cents,
                "expected_cents": expected_cents,
                "deals": cards,
            }
        )
        if stage["key"] in OPEN_STAGES:
            totals["open_value_cents"] += value_cents
            totals["open_expected_cents"] += expected_cents
            totals["open_deals"] += len(cards)

    return {"today": today.isoformat(), "totals": totals, "columns": columns}

