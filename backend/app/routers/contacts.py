from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..models import ActivityCreate, ContactCreate, ContactPatch
from ..services import activities as activity_service
from ..services import contacts as service

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(
    connection: Connection = Depends(connection_dependency),
    q: str | None = None,
    status: str | None = None,
    sort: str | None = None,
    dir: str | None = Query(default=None),
    page: int | None = None,
) -> dict:
    return service.list_contacts(connection, q, status, sort, dir, page)


@router.post("", status_code=201)
def create_contact(
    payload: ContactCreate,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        return service.create_contact(
            connection, payload.model_dump(), request.app.state.clock.now()
        )


@router.get("/{contact_id}")
def get_contact(
    contact_id: int,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    return service.contact_detail(
        connection, contact_id, request.app.state.clock.today()
    )


@router.patch("/{contact_id}")
def patch_contact(
    contact_id: int,
    payload: ContactPatch,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        return service.patch_contact(
            connection,
            contact_id,
            payload.model_dump(exclude_unset=True),
            request.app.state.clock.now(),
        )


@router.get("/{contact_id}/deletion")
def preview_contact_deletion(
    contact_id: int, connection: Connection = Depends(connection_dependency)
) -> dict:
    return service.contact_deletion_preview(connection, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(
    contact_id: int, connection: Connection = Depends(connection_dependency)
) -> Response:
    with connection.begin():
        service.delete_contact(connection, contact_id)
    return Response(status_code=204)


@router.post("/{contact_id}/activities", status_code=201)
def log_contact_activity(
    contact_id: int,
    payload: ActivityCreate,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        service.fetch_contact(connection, contact_id)
        return activity_service.create_activity(
            connection,
            "contact",
            contact_id,
            payload.model_dump(),
            request.app.state.clock.now(),
        )
