"""The built frontend, ``/config.json`` and ``/healthz``: everything served without sign-in.

None of it holds records. Any other path outside ``/api`` gets ``index.html``
so a deep link survives a reload; a missing file with an extension is a 404.
"""

from __future__ import annotations

import re
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse

from .settings import REPO_ROOT, Settings

DIST_DIR = REPO_ROOT / "frontend" / "dist"
NO_CACHE = "no-cache"
A_YEAR = "public, max-age=31536000, immutable"
# Vite names built assets like ``index-B3x9_kQe.js``.
HASHED_NAME = re.compile(r"-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$")


def _cache_control(path: Path) -> str:
    return A_YEAR if HASHED_NAME.search(path.name) else NO_CACHE


def _file_inside(dist: Path, relative: str) -> Path | None:
    """The file at ``relative`` under ``dist``, refusing any path that escapes it."""
    root = dist.resolve()
    candidate = (root / relative).resolve()
    if not candidate.is_relative_to(root):
        raise HTTPException(status_code=404, detail="Not found")
    return candidate if candidate.is_file() else None


def _index(dist: Path) -> FileResponse:
    index = dist / "index.html"
    if not index.is_file():
        raise HTTPException(status_code=404, detail="The frontend isn't built. Run npm run build.")
    return FileResponse(index, headers={"Cache-Control": NO_CACHE})


def mount_frontend(app: FastAPI, settings: Settings, dist: Path = DIST_DIR) -> None:
    @app.get("/healthz", include_in_schema=False)
    def healthz() -> dict:
        return {"status": "ok"}

    @app.get("/config.json", include_in_schema=False)
    def config() -> JSONResponse:
        return JSONResponse(
            {
                "supabase_url": settings.supabase_url,
                "supabase_publishable_key": settings.supabase_publishable_key,
            },
            headers={"Cache-Control": "no-store"},
        )

    @app.get("/{path:path}", include_in_schema=False)
    def built_files(path: str) -> FileResponse:
        file = _file_inside(dist, path) if path else None
        if file is not None:
            return FileResponse(file, headers={"Cache-Control": _cache_control(file)})
        if Path(path).suffix:
            raise HTTPException(status_code=404, detail="Not found")
        return _index(dist)
