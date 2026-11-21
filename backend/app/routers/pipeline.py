from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.engine import Connection

from ..db import connection_dependency
from ..services.pipeline import pipeline

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline")
def get_pipeline(
    request: Request, connection: Connection = Depends(connection_dependency)
) -> dict:
    return pipeline(connection, request.app.state.clock.today())
