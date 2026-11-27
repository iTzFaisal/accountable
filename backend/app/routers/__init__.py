"""API routers for Accountable, and what every route shares."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from ..clock import timezone_named, today_in

UNKNOWN_TIMEZONE = "Unknown timezone."


@dataclass(frozen=True)
class RequestTime:
    """Now in UTC, and today in the timezone the browser sent (BR17)."""

    now: datetime
    today: date


def request_time(request: Request) -> RequestTime:
    zone = timezone_named(request.headers.get("x-timezone"))
    if zone is None:
        raise HTTPException(status_code=400, detail=UNKNOWN_TIMEZONE)
    now = request.app.state.clock.now()
    return RequestTime(now=now, today=today_in(now, zone))


RequestTimeDep = Annotated[RequestTime, Depends(request_time)]
