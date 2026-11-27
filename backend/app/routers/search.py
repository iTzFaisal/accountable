from __future__ import annotations

from fastapi import APIRouter, Query
from pydantic import BaseModel

from ..db import ConnectionDep
from ..services.search import search_all

router = APIRouter(tags=["search"])

MAX_QUERY_LENGTH = 120


class SearchResult(BaseModel):
    id: int
    name: str
    detail: str | None


class SearchGroup(BaseModel):
    items: list[SearchResult]
    has_more: bool


class SearchResponse(BaseModel):
    organizations: SearchGroup
    contacts: SearchGroup
    deals: SearchGroup


@router.get("/search")
def search(
    connection: ConnectionDep, q: str = Query(default="", max_length=MAX_QUERY_LENGTH)
) -> SearchResponse:
    return SearchResponse.model_validate(search_all(connection, q))
