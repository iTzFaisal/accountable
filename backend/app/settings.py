"""The settings, read once at start-up (H5-H7).

The environment wins over ``.env``. Local and shared mode are chosen by the
entry point, never by which settings happen to be present, so ``npm run dev``
can't reach the shared data just because ``DATABASE_URL`` sits in ``.env``.
Error messages name a setting and never print its value.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from urllib.parse import urlparse

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env"
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"
LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}


class Mode(Enum):
    LOCAL = "local"
    SHARED = "shared"


class SettingsError(ValueError):
    """A setting is missing or malformed. The message names it, never its value."""


@dataclass(frozen=True)
class Settings:
    mode: Mode
    supabase_url: str
    supabase_publishable_key: str
    database_url: str | None = None
    db_path: Path = DEFAULT_DB_PATH

    @property
    def uses_postgres(self) -> bool:
        return self.database_url is not None


def read_env_file(path: Path) -> dict[str, str]:
    """``KEY=value`` lines from a dotenv file; comments, blanks and quotes handled."""
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.removeprefix("export ").partition("=")
        values[key.strip()] = _unquote(value.strip())
    return values


def _unquote(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
        return value[1:-1]
    return value


def merged_environment(
    environ: Mapping[str, str] | None = None, env_file: Path | None = None
) -> dict[str, str]:
    """``.env`` underneath, the real environment on top."""
    merged = read_env_file(env_file or ENV_FILE)
    merged.update(os.environ if environ is None else environ)
    return merged


def is_loopback_url(url: str) -> bool:
    return (urlparse(url).hostname or "") in LOOPBACK_HOSTS


def _required(values: Mapping[str, str], name: str) -> str:
    value = values.get(name, "").strip()
    if not value:
        raise SettingsError(f"{name} is missing. Set it in .env or the environment.")
    return value


def _supabase_url(values: Mapping[str, str]) -> str:
    url = _required(values, "SUPABASE_URL").rstrip("/")
    parsed = urlparse(url)
    if not parsed.hostname or parsed.scheme not in ("http", "https"):
        raise SettingsError("SUPABASE_URL is not a valid address.")
    if parsed.scheme == "http" and not is_loopback_url(url):
        raise SettingsError("SUPABASE_URL must use https.")
    return url


def _publishable_key(values: Mapping[str, str]) -> str:
    key = _required(values, "SUPABASE_PUBLISHABLE_KEY")
    if key.startswith("sb_secret_"):
        raise SettingsError(
            "SUPABASE_PUBLISHABLE_KEY is a secret key. Use the publishable key instead."
        )
    return key


def _database_url(values: Mapping[str, str]) -> str:
    url = _required(values, "DATABASE_URL")
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname:
        raise SettingsError("DATABASE_URL is not a valid Postgres address.")
    return url


def _db_path(values: Mapping[str, str]) -> Path:
    configured = values.get("ACCOUNTABLE_DB_PATH", "").strip()
    if not configured:
        return DEFAULT_DB_PATH
    path = Path(configured).expanduser()
    return path if path.is_absolute() else REPO_ROOT / path


def load_settings(
    mode: Mode,
    environ: Mapping[str, str] | None = None,
    env_file: Path | None = None,
) -> Settings:
    values = merged_environment(environ, env_file)
    supabase_url = _supabase_url(values)
    key = _publishable_key(values)
    if mode is Mode.LOCAL:
        return Settings(mode, supabase_url, key, db_path=_db_path(values))
    database_url = _database_url(values)
    if is_loopback_url(supabase_url):
        raise SettingsError(
            "SUPABASE_URL points at this computer, which is only allowed with the local database."
        )
    return Settings(mode, supabase_url, key, database_url=database_url)


def local_db_path(environ: Mapping[str, str] | None = None, env_file: Path | None = None) -> Path:
    """The local SQLite file alone, for the seed command, which needs no Supabase."""
    return _db_path(merged_environment(environ, env_file))
