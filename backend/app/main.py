"""The FastAPI app: its factories, start-up, the signed-in ``/api`` router and error handlers.

``local_app`` (``npm run dev``) and ``shared_app`` (``npm start``, Render) are
factories for ``uvicorn --factory``, so importing this module reads no settings.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Engine

from .auth import JwksVerifier, Verifier, require_person
from .clock import Clock
from .db import create_postgres_engine, create_sqlite_engine, initialize_database
from .frontend import DIST_DIR, mount_frontend
from .routers import (
    activities,
    contacts,
    dashboard,
    deals,
    me,
    meta,
    organizations,
    pipeline,
    request_time,
    search,
)
from .settings import Mode, Settings, load_settings

RECORD_ROUTERS = (
    meta.router,
    me.router,
    search.router,
    dashboard.router,
    organizations.router,
    contacts.router,
    deals.router,
    pipeline.router,
    activities.router,
)
ALL_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


def _validation_message(error: dict) -> str:
    message = str(error.get("msg", "Invalid value"))
    for prefix in ("Value error, ", "Assertion failed, "):
        if message.startswith(prefix):
            message = message[len(prefix) :]
    return message


async def _validation_handler(_request, exc: RequestValidationError) -> JSONResponse:
    details = [
        {
            "loc": [str(part) for part in error.get("loc", ())],
            "msg": _validation_message(error),
            "type": error.get("type", "value_error"),
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})


def api_router() -> APIRouter:
    """Every API route, behind sign-in first and the request's timezone second.

    The catch-all comes last, so an unknown ``/api`` path is 401 before sign-in
    and 404 after, never the app's ``index.html``.
    """
    router = APIRouter(prefix="/api", dependencies=[Depends(require_person), Depends(request_time)])
    for record_router in RECORD_ROUTERS:
        router.include_router(record_router)

    @router.api_route("", methods=ALL_METHODS, include_in_schema=False)
    @router.api_route("/{path:path}", methods=ALL_METHODS, include_in_schema=False)
    def unknown_api_path(path: str = "") -> None:
        raise HTTPException(status_code=404, detail="Not found")

    return router


def create_app(
    settings: Settings,
    engine: Engine,
    clock: Clock | None = None,
    verifier: Verifier | None = None,
    initialize: bool = True,
    frontend_dist: Path = DIST_DIR,
) -> FastAPI:
    """Build the app. Tests pass their own engine, clock and verifier, and ``initialize=False``."""
    resolved_clock = clock or Clock()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if initialize:
            initialize_database(engine, resolved_clock.now())
        yield

    app = FastAPI(
        title="Accountable",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.engine = engine
    app.state.clock = resolved_clock
    app.state.verifier = verifier or JwksVerifier(settings.supabase_url)
    app.exception_handler(RequestValidationError)(_validation_handler)
    app.include_router(api_router())
    mount_frontend(app, settings, frontend_dist)
    return app


def local_app() -> FastAPI:
    """``npm run dev``: the local SQLite database, whatever else ``.env`` holds (H5, H7)."""
    settings = load_settings(Mode.LOCAL)
    return create_app(settings, create_sqlite_engine(settings.db_path))


def shared_app() -> FastAPI:
    """``npm start`` and Render: the shared Postgres database on Supabase."""
    settings = load_settings(Mode.SHARED)
    if settings.database_url is None:
        raise RuntimeError("Shared mode needs DATABASE_URL")
    return create_app(settings, create_postgres_engine(settings.database_url))


def listen_host(environ: dict[str, str] | None = None) -> str:
    """Loopback on a developer's computer; every interface on Render, which sets ``RENDER``."""
    values = os.environ if environ is None else environ
    return "0.0.0.0" if values.get("RENDER") else "127.0.0.1"


def main() -> None:
    import uvicorn

    uvicorn.run(
        "app.main:shared_app",
        factory=True,
        host=listen_host(),
        port=int(os.environ.get("PORT") or 8000),
        proxy_headers=True,
    )


if __name__ == "__main__":
    main()
