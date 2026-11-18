from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..models import OrganizationCreate, OrganizationPatch
from ..services import organizations as service

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(
    connection: Connection = Depends(connection_dependency),
    q: str | None = None,
    sort: str | None = None,
    dir: str | None = Query(default=None),
    page: int | None = None,
) -> dict:
    return service.list_organizations(connection, q, sort, dir, page)


@router.post("", status_code=201)
def create_organization(
    payload: OrganizationCreate,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        return service.create_organization(
            connection,
            payload.model_dump(),
            request.app.state.clock.now(),
        )


@router.get("/{organization_id}")
def get_organization(
    organization_id: int,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    return service.organization_detail(
        connection, organization_id, request.app.state.clock.today()
    )


@router.patch("/{organization_id}")
def patch_organization(
    organization_id: int,
    payload: OrganizationPatch,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        return service.patch_organization(
            connection,
            organization_id,
            payload.model_dump(exclude_unset=True),
            request.app.state.clock.now(),
        )


@router.get("/{organization_id}/deletion")
def preview_organization_deletion(
    organization_id: int, connection: Connection = Depends(connection_dependency)
) -> dict:
    return service.organization_deletion_preview(connection, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(
    organization_id: int, connection: Connection = Depends(connection_dependency)
) -> Response:
    with connection.begin():
        service.delete_organization(connection, organization_id)
    return Response(status_code=204)
