from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Query, Response
from sqlalchemy.engine import Connection

from ..auth import CurrentPerson
from ..db import ConnectionDep
from ..models import ActivityCreate, DealCreate, DealMove, DealPatch
from ..services import activities as activity_service
from ..services import deals as service
from . import RequestTimeDep

router = APIRouter(prefix="/deals", tags=["deals"])


def _response(
    connection: Connection,
    deal_id: int,
    today: date,
    promoted: dict | None = None,
) -> dict:
    payload = service.deal_from_row(service.fetch_deal(connection, deal_id), today)
    payload["promoted_contact"] = promoted
    return payload


@router.get("")
def list_deals(
    time: RequestTimeDep,
    connection: ConnectionDep,
    q: str | None = None,
    sort: str | None = None,
    dir: str | None = Query(default=None),
    page: int | None = None,
) -> dict:
    return service.list_deals(connection, q, sort, dir, page, time.today)


@router.post("", status_code=201)
def create_deal(
    payload: DealCreate,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        created, promoted = service.create_deal(
            connection, payload.model_dump(), person, time.today, time.now
        )
        return _response(connection, created["id"], time.today, promoted)


@router.get("/{deal_id}")
def get_deal(deal_id: int, time: RequestTimeDep, connection: ConnectionDep) -> dict:
    payload = service.deal_from_row(service.fetch_deal(connection, deal_id), time.today)
    payload["timeline"] = activity_service.deal_timeline(connection, deal_id)
    return payload


@router.patch("/{deal_id}")
def patch_deal(
    deal_id: int,
    payload: DealPatch,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        promoted = service.patch_deal(
            connection,
            deal_id,
            payload.model_dump(exclude_unset=True),
            person,
            time.today,
            time.now,
        )
        return _response(connection, deal_id, time.today, promoted)


@router.patch("/{deal_id}/move")
def move_deal(
    deal_id: int,
    payload: DealMove,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        promoted = service.move_deal(
            connection,
            deal_id,
            payload.stage,
            payload.position,
            person,
            time.today,
            time.now,
        )
        return _response(connection, deal_id, time.today, promoted)


@router.get("/{deal_id}/deletion")
def preview_deal_deletion(deal_id: int, time: RequestTimeDep, connection: ConnectionDep) -> dict:
    payload = service.deal_from_row(service.fetch_deal(connection, deal_id), time.today)
    return {
        "deal": payload,
        "activities": service.deal_activity_count(connection, deal_id),
    }


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, connection: ConnectionDep) -> Response:
    with connection.begin():
        service.delete_deal(connection, deal_id)
    return Response(status_code=204)


@router.post("/{deal_id}/activities", status_code=201)
def log_deal_activity(
    deal_id: int,
    payload: ActivityCreate,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        service.fetch_deal(connection, deal_id)
        return activity_service.create_activity(
            connection, "deal", deal_id, payload.model_dump(), person, time.now
        )
