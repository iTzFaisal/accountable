from __future__ import annotations

from fastapi import APIRouter

from ..auth import CurrentPerson
from ..services import people

router = APIRouter(tags=["me"])


@router.get("/me")
def get_me(person: CurrentPerson) -> dict:
    return people.me(person)
