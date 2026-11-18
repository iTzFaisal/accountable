"""API routers for Accountable."""

from __future__ import annotations

from datetime import datetime

from fastapi import Request


def current_clock(request: Request):
    return request.app.state.clock


def now_of(request: Request) -> datetime:
    return request.app.state.clock.now()
