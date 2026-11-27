from __future__ import annotations

from fastapi import APIRouter

from ..db import ConnectionDep
from ..services.dashboard import dashboard
from . import RequestTimeDep

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(time: RequestTimeDep, connection: ConnectionDep) -> dict:
    return dashboard(connection, time.today)
