from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..models import ActivityCreate, DealCreate, DealMove, DealPatch
from ..services import activities as activity_service
from ..services import deals as service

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
    request: Request,
    connection: Connection = Depends(connection_dependency),
    q: str | None = None,
    sort: str | None = None,
    dir: str | None = Query(default=None),
    page: int | None = None,
) -> dict:
    return service.list_deals(
        connection, q, sort, dir, page, request.app.state.clock.today()
    )


@router.post("", status_code=201)
def create_deal(
    payload: DealCreate,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    today = request.app.state.clock.today()
    with connection.begin():
        created, promoted = service.create_deal(
            connection, payload.model_dump(), today, request.app.state.clock.now()
        )
        return _response(connection, created["id"], today, promoted)


@router.get("/{deal_id}")
def get_deal(
    deal_id: int,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    today = request.app.state.clock.today()
    payload = service.deal_from_row(service.fetch_deal(connection, deal_id), today)
    payload["timeline"] = activity_service.deal_timeline(connection, deal_id)
    return payload


@router.patch("/{deal_id}")
def patch_deal(
    deal_id: int,
    payload: DealPatch,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    today = request.app.state.clock.today()
    with connection.begin():
        promoted = service.patch_deal(
            connection,
            deal_id,
            payload.model_dump(exclude_unset=True),
            today,
            request.app.state.clock.now(),
        )
        return _response(connection, deal_id, today, promoted)


@router.patch("/{deal_id}/move")
def move_deal(
    deal_id: int,
    payload: DealMove,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    today = request.app.state.clock.today()
    with connection.begin():
        promoted = service.move_deal(
            connection,
            deal_id,
            payload.stage,
            payload.position,
            today,
            request.app.state.clock.now(),
        )
        return _response(connection, deal_id, today, promoted)


@router.get("/{deal_id}/deletion")
def preview_deal_deletion(
    deal_id: int,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    payload = service.deal_from_row(
        service.fetch_deal(connection, deal_id), request.app.state.clock.today()
    )
    return {
        "deal": payload,
        "activities": service.deal_activity_count(connection, deal_id),
    }


@router.delete("/{deal_id}", status_code=204)
def delete_deal(
    deal_id: int,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> Response:
    with connection.begin():
        service.delete_deal(
            connection, deal_id, request.app.state.clock.now()
        )
    return Response(status_code=204)


@router.post("/{deal_id}/activities", status_code=201)
def log_deal_activity(
    deal_id: int,
    payload: ActivityCreate,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        service.fetch_deal(connection, deal_id)
        return activity_service.create_activity(
            connection,
            "deal",
            deal_id,
            payload.model_dump(),
            request.app.state.clock.now(),
        )
