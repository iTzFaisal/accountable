from __future__ import annotations

from fastapi import APIRouter, Request

from ..services.deals import STAGE_INFO
from ..services.list_query import PAGE_SIZE

router = APIRouter(tags=["meta"])


@router.get("/meta")
def get_meta(request: Request) -> dict:
    clock = request.app.state.clock
    return {
        "today": clock.today().isoformat(),
        "stages": STAGE_INFO,
        "contact_statuses": ["lead", "qualified", "customer"],
        "activity_types": ["note", "call", "email"],
        "page_size": PAGE_SIZE,
    }
