from __future__ import annotations

from fastapi import APIRouter

from ..db import ConnectionDep
from ..services.pipeline import pipeline
from . import RequestTimeDep

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline")
def get_pipeline(time: RequestTimeDep, connection: ConnectionDep) -> dict:
    return pipeline(connection, time.today)
