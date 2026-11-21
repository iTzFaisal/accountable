from __future__ import annotations

from fastapi import APIRouter, Request

from ..db import ConnectionDep
from ..services.dashboard import dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(request: Request, connection: ConnectionDep) -> dict:
    return dashboard(connection, request.app.state.clock.today())
