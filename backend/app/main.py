"""FastAPI application factory, startup and error handlers."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .clock import Clock
from .db import create_sqlite_engine, database_path, initialize_database
from .routers import (
    activities,
    contacts,
    dashboard,
    deals,
    meta,
    organizations,
    pipeline,
)


def _validation_message(error: dict) -> str:
    message = str(error.get("msg", "Invalid value"))
    for prefix in ("Value error, ", "Assertion failed, "):
        if message.startswith(prefix):
            message = message[len(prefix) :]
    return message


def create_app(
    db_path: str | Path | None = None,
    engine=None,
    clock: Clock | None = None,
    initialize: bool = True,
) -> FastAPI:
    """Build the app. Tests pass an ``engine`` and ``initialize=False``."""
    resolved_engine = engine or create_sqlite_engine(db_path or database_path())
    resolved_clock = clock or Clock()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if initialize:
            initialize_database(resolved_engine, resolved_clock.now())
        yield

    app = FastAPI(
        title="Accountable",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.state.engine = resolved_engine
    app.state.clock = resolved_clock

    @app.exception_handler(RequestValidationError)
    async def validation_handler(
        _request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            {
                "loc": [str(part) for part in error.get("loc", ())],
                "msg": _validation_message(error),
                "type": error.get("type", "value_error"),
            }
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": details})

    app.include_router(meta.router, prefix="/api")
    app.include_router(dashboard.router, prefix="/api")
    app.include_router(organizations.router, prefix="/api")
    app.include_router(contacts.router, prefix="/api")
    app.include_router(deals.router, prefix="/api")
    app.include_router(pipeline.router, prefix="/api")
    app.include_router(activities.router, prefix="/api")
    return app


app = create_app()
