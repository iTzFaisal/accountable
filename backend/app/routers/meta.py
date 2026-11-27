from __future__ import annotations

from fastapi import APIRouter

from ..services.deals import STAGE_INFO
from ..services.list_query import PAGE_SIZE
from . import RequestTimeDep

router = APIRouter(tags=["meta"])


@router.get("/meta")
def get_meta(time: RequestTimeDep) -> dict:
    return {
        "today": time.today.isoformat(),
        "stages": STAGE_INFO,
        "contact_statuses": ["lead", "qualified", "customer"],
        "activity_types": ["note", "call", "email"],
        "page_size": PAGE_SIZE,
    }
