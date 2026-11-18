from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..models import ActivityPatch
from ..services import activities as service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.patch("/{activity_id}")
def patch_activity(
    activity_id: int,
    payload: ActivityPatch,
    request: Request,
    connection: Connection = Depends(connection_dependency),
) -> dict:
    with connection.begin():
        return service.patch_activity(
            connection,
            activity_id,
            payload.model_dump(exclude_unset=True),
            request.app.state.clock.now(),
        )


@router.delete("/{activity_id}", status_code=204)
def delete_activity(
    activity_id: int, connection: Connection = Depends(connection_dependency)
) -> Response:
    with connection.begin():
        service.delete_activity(connection, activity_id)
    return Response(status_code=204)
