from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..services.dashboard import dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(
    request: Request, connection: Connection = Depends(connection_dependency)
) -> dict:
    return dashboard(connection, request.app.state.clock.today())
