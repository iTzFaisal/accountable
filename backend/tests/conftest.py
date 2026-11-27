"""Shared backend fixtures: a fresh temp database, a fixed clock, signed-in clients.

By default ``client`` and ``seeded_client`` send a valid token for a made-up
person and an ``X-Timezone``, as the browser does. Nothing here reads ``.env``
or reaches beyond loopback.
"""

from __future__ import annotations

import ipaddress
import os
import socket
import time as wall_clock
from collections.abc import Callable
from datetime import UTC, date, datetime, time
from pathlib import Path

import pytest
import tokens
from app.auth import JwksVerifier, Person, Verifier
from app.clock import FixedClock
from app.db import create_schema, create_sqlite_engine
from app.frontend import DIST_DIR
from app.main import create_app
from app.seed import seed_database
from app.settings import Mode, Settings
from factory import Factory
from fastapi import FastAPI
from fastapi.testclient import TestClient

FIXED_NOW = datetime(2026, 11, 18, 12, 0, 0, tzinfo=UTC)
FIXED_TODAY = date(2026, 11, 18)
TEST_TIMEZONE = "UTC"
TIME_LIMIT_SECONDS = 1.0

__all__ = ["Factory", "at", "headers_for", "make_app", "settings_for_tests"]


# ---------------------------------------------------------------------------
# Guards: no network beyond loopback, and a time limit per test (Q6, Q10)
# ---------------------------------------------------------------------------

_real_connect = socket.socket.connect


def _is_loopback(address) -> bool:
    if not isinstance(address, tuple):
        return True  # a Unix socket path
    host = str(address[0])
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _guarded_connect(self, address):
    if not _is_loopback(address):
        raise RuntimeError(f"Backend tests must not reach the network: {address!r}")
    return _real_connect(self, address)


@pytest.fixture(autouse=True, scope="session")
def _no_network():
    socket.socket.connect = _guarded_connect  # type: ignore[method-assign]
    yield
    socket.socket.connect = _real_connect  # type: ignore[method-assign]


@pytest.fixture(autouse=True)
def _time_limit():
    started = wall_clock.perf_counter()
    yield
    elapsed = wall_clock.perf_counter() - started
    if elapsed > TIME_LIMIT_SECONDS and not os.environ.get("CI"):
        pytest.fail(f"Took {elapsed:.2f}s; every unit test must finish in under a second.")


@pytest.fixture(autouse=True)
def _computer_in_utc(monkeypatch):
    """The seed and the pre-sign-in upgrade read the computer's timezone; pin it."""
    monkeypatch.setenv("TZ", "UTC")


# ---------------------------------------------------------------------------
# The app
# ---------------------------------------------------------------------------


def settings_for_tests(db_path=None) -> Settings:
    return Settings(
        Mode.LOCAL,
        supabase_url=tokens.SUPABASE_URL,
        supabase_publishable_key=tokens.PUBLISHABLE_KEY,
        **({"db_path": db_path} if db_path else {}),
    )


def verifier_for_tests() -> JwksVerifier:
    return JwksVerifier(tokens.SUPABASE_URL, fetch=lambda _url: tokens.jwks())


def make_app(
    engine,
    now: datetime = FIXED_NOW,
    verifier: Verifier | None = None,
    initialize: bool = False,
    frontend_dist: Path = DIST_DIR,
) -> FastAPI:
    """The app on a test engine, with a fixed clock and the tests' own keys."""
    return create_app(
        settings_for_tests(),
        engine,
        clock=FixedClock(now),
        verifier=verifier or verifier_for_tests(),
        initialize=initialize,
        frontend_dist=frontend_dist,
    )


def headers_for(person: Person = tokens.PRIYA, timezone: str = TEST_TIMEZONE) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens.good(person)}", "X-Timezone": timezone}


@pytest.fixture
def fixed_now() -> datetime:
    return FIXED_NOW


@pytest.fixture
def fixed_today() -> date:
    return FIXED_TODAY


@pytest.fixture
def engine(tmp_path):
    engine = create_sqlite_engine(tmp_path / "accountable-test.db")
    create_schema(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def factory(engine, fixed_now) -> Factory:
    return Factory(engine, fixed_now)


@pytest.fixture
def app(engine, fixed_now) -> FastAPI:
    return make_app(engine, fixed_now)


@pytest.fixture
def client(app):
    with TestClient(app, headers=headers_for()) as test_client:
        yield test_client


@pytest.fixture
def anonymous_client(app):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client_as(app) -> Callable[[Person], TestClient]:
    """A client signed in as someone else, on the same app and database."""

    def build(person: Person) -> TestClient:
        return TestClient(app, headers=headers_for(person))

    return build


@pytest.fixture
def seeded(engine, fixed_now):
    seed_database(engine, now=fixed_now)
    return engine


@pytest.fixture
def seeded_client(seeded, fixed_now):
    with TestClient(make_app(seeded, fixed_now), headers=headers_for()) as test_client:
        yield test_client


def at(hour: int, minute: int = 0) -> datetime:
    return datetime.combine(FIXED_TODAY, time(hour, minute), tzinfo=UTC)
