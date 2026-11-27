from __future__ import annotations

from fastapi import APIRouter, Query, Response

from ..auth import CurrentPerson
from ..db import ConnectionDep
from ..models import OrganizationCreate, OrganizationPatch
from ..services import organizations as service
from . import RequestTimeDep

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(
    connection: ConnectionDep,
    q: str | None = None,
    sort: str | None = None,
    dir: str | None = Query(default=None),
    page: int | None = None,
) -> dict:
    return service.list_organizations(connection, q, sort, dir, page)


@router.post("", status_code=201)
def create_organization(
    payload: OrganizationCreate,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        return service.create_organization(connection, payload.model_dump(), person, time.now)


@router.get("/{organization_id}")
def get_organization(organization_id: int, time: RequestTimeDep, connection: ConnectionDep) -> dict:
    return service.organization_detail(connection, organization_id, time.today)


@router.patch("/{organization_id}")
def patch_organization(
    organization_id: int,
    payload: OrganizationPatch,
    person: CurrentPerson,
    time: RequestTimeDep,
    connection: ConnectionDep,
) -> dict:
    with connection.begin():
        return service.patch_organization(
            connection,
            organization_id,
            payload.model_dump(exclude_unset=True),
            person,
            time.now,
        )


@router.get("/{organization_id}/deletion")
def preview_organization_deletion(organization_id: int, connection: ConnectionDep) -> dict:
    return service.organization_deletion_preview(connection, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, connection: ConnectionDep) -> Response:
    with connection.begin():
        service.delete_organization(connection, organization_id)
    return Response(status_code=204)
