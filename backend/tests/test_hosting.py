"""Settings, the two databases, and the built app served from one origin (H1-H7)."""

from __future__ import annotations

import pytest
import tokens
from app import main, settings
from app.db import create_postgres_engine, postgres_driver_url
from app.main import listen_host
from app.settings import Mode, SettingsError, load_settings
from conftest import headers_for, make_app
from fastapi.testclient import TestClient
from sqlalchemy import QueuePool, create_engine

SECRET_LOOKING_URL = (
    "postgresql://postgres.abcd:hunter2-password@aws-0.pooler.supabase.com:5432/postgres"
)
GOOD = {
    "SUPABASE_URL": "https://abcd.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_made_up",
    "DATABASE_URL": SECRET_LOOKING_URL,
}


@pytest.fixture
def no_env_file(tmp_path, monkeypatch):
    """Point the settings at an empty ``.env`` so the developer's own never leaks in."""
    path = tmp_path / ".env"
    path.write_text("")
    monkeypatch.setattr(settings, "ENV_FILE", path)
    for name in (*GOOD, "ACCOUNTABLE_DB_PATH", "RENDER"):
        monkeypatch.delenv(name, raising=False)
    return path


def _refusal(mode: Mode, values: dict[str, str]) -> str:
    with pytest.raises(SettingsError) as raised:
        load_settings(mode, environ=values)
    return str(raised.value)


def test_the_local_factory_uses_sqlite_even_with_database_url(no_env_file, monkeypatch, tmp_path):
    for name, value in GOOD.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "local.db"))
    app = main.local_app()
    assert app.state.engine.dialect.name == "sqlite"
    assert app.state.engine.url.database == str(tmp_path / "local.db")


def test_the_shared_factory_uses_postgres(no_env_file, monkeypatch):
    for name, value in GOOD.items():
        monkeypatch.setenv(name, value)
    app = main.shared_app()
    assert app.state.engine.dialect.name == "postgresql"


def test_the_shared_factory_needs_database_url(no_env_file, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", GOOD["SUPABASE_URL"])
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", GOOD["SUPABASE_PUBLISHABLE_KEY"])
    with pytest.raises(SettingsError, match="DATABASE_URL"):
        main.shared_app()


@pytest.mark.parametrize("name", sorted(GOOD))
def test_a_missing_setting_is_named(no_env_file, name):
    values = {key: value for key, value in GOOD.items() if key != name}
    assert name in _refusal(Mode.SHARED, values)


@pytest.mark.parametrize(
    ("name", "value", "problem"),
    [
        ("SUPABASE_URL", "not a url", "not a valid address"),
        ("SUPABASE_URL", "ftp://abcd.supabase.co", "not a valid address"),
        ("SUPABASE_URL", "http://abcd.supabase.co", "must use https"),
        ("DATABASE_URL", "mysql://someone:pw@db.example/x", "not a valid Postgres address"),
        ("DATABASE_URL", "postgresql://", "not a valid Postgres address"),
        ("SUPABASE_PUBLISHABLE_KEY", "sb_secret_not_real", "secret key"),
    ],
)
def test_a_malformed_setting_is_named_without_its_value(no_env_file, name, value, problem):
    message = _refusal(Mode.SHARED, {**GOOD, name: value})
    assert name in message
    assert problem in message
    assert value not in message


def test_no_message_prints_the_database_password(no_env_file):
    message = _refusal(Mode.SHARED, {**GOOD, "SUPABASE_PUBLISHABLE_KEY": "sb_secret_x"})
    assert "hunter2" not in message


def test_a_loopback_supabase_url_is_refused_with_postgres(no_env_file):
    message = _refusal(Mode.SHARED, {**GOOD, "SUPABASE_URL": "http://127.0.0.1:8002"})
    assert "SUPABASE_URL" in message


def test_a_loopback_supabase_url_is_fine_with_the_local_database(no_env_file):
    loaded = load_settings(Mode.LOCAL, environ={**GOOD, "SUPABASE_URL": "http://127.0.0.1:8002"})
    assert loaded.supabase_url == "http://127.0.0.1:8002"
    assert loaded.database_url is None


def test_the_environment_wins_over_the_env_file(no_env_file):
    no_env_file.write_text(
        "# a comment\n"
        'SUPABASE_URL="https://from-file.supabase.co"\n'
        "SUPABASE_PUBLISHABLE_KEY=sb_publishable_from_file\n"
        "export ACCOUNTABLE_DB_PATH='data/from-file.db'\n"
    )
    loaded = load_settings(Mode.LOCAL, environ={"SUPABASE_URL": "https://from-env.supabase.co"})
    assert loaded.supabase_url == "https://from-env.supabase.co"
    assert loaded.supabase_publishable_key == "sb_publishable_from_file"
    assert loaded.db_path == settings.REPO_ROOT / "data" / "from-file.db"


def test_postgres_addresses_in_either_spelling_reach_psycopg():
    assert postgres_driver_url("postgres://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert postgres_driver_url("postgresql://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    with pytest.raises(ValueError):
        postgres_driver_url("mysql://u:p@h/db")


def test_the_postgres_pool_is_small_checked_and_encrypted():
    engine = create_postgres_engine("postgresql://u:p@db.invalid/postgres")
    pool = engine.pool
    assert isinstance(pool, QueuePool)
    assert pool.size() == 5
    assert pool._pre_ping
    assert engine.url.query["sslmode"] == "require"
    disabled = create_postgres_engine("postgres://u:p@h/db?sslmode=disable")
    assert disabled.url.query["sslmode"] == "require"
    stricter = create_postgres_engine("postgres://u:p@h/db?sslmode=verify-full")
    assert stricter.url.query["sslmode"] == "verify-full"


def test_it_listens_on_loopback_except_on_render():
    assert listen_host({}) == "127.0.0.1"
    assert listen_host({"RENDER": "true"}) == "0.0.0.0"


# ---------------------------------------------------------------------------
# The built app
# ---------------------------------------------------------------------------


@pytest.fixture
def dist(tmp_path):
    root = tmp_path / "dist"
    (root / "assets").mkdir(parents=True)
    (root / "index.html").write_text("<!doctype html><title>Accountable</title>")
    (root / "assets" / "index-B3x9_kQe.js").write_text("console.log('app')")
    (root / "favicon.svg").write_text("<svg/>")
    (tmp_path / "secret.txt").write_text("outside")
    return root


@pytest.fixture
def served(engine, dist):
    with TestClient(make_app(engine, frontend_dist=dist)) as client:
        yield client


def test_config_returns_exactly_the_url_and_publishable_key_uncached(served):
    response = served.get("/config.json")
    assert response.json() == {
        "supabase_url": tokens.SUPABASE_URL,
        "supabase_publishable_key": tokens.PUBLISHABLE_KEY,
    }
    assert response.headers["cache-control"] == "no-store"


def test_healthz_never_touches_the_database(dist):
    broken = create_engine("sqlite:////nonexistent-directory/nowhere.db")
    with TestClient(make_app(broken, frontend_dist=dist)) as client:
        assert client.get("/healthz").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/", "/organizations", "/deals/12", "/contacts/3/anything"])
def test_a_deep_link_serves_the_app_uncached(served, path):
    response = served.get(path)
    assert response.status_code == 200
    assert "<title>Accountable</title>" in response.text
    assert response.headers["cache-control"] == "no-cache"


def test_an_unknown_api_path_never_serves_the_app(served):
    signed_out = served.get("/api/organizations/1/nowhere")
    assert signed_out.status_code == 401
    for method in ("GET", "HEAD", "OPTIONS"):
        assert served.request(method, "/api").status_code == 401, method
        assert served.request(method, "/api/organizations/x/y").status_code == 401, method
    signed_in = served.get("/api/nowhere", headers=headers_for())
    assert signed_in.status_code == 404
    assert signed_in.json() == {"detail": "Not found"}


def test_a_missing_file_with_an_extension_is_404(served):
    assert served.get("/assets/missing-abcdefgh.js").status_code == 404
    assert served.get("/robots.txt").status_code == 404


@pytest.mark.parametrize(
    "path", ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt"]
)
def test_no_path_escapes_the_built_files(served, path):
    response = served.get(path)
    assert "outside" not in response.text
    assert response.status_code in (200, 404)


def test_hashed_files_are_cached_for_a_year_and_others_are_not(served):
    hashed = served.get("/assets/index-B3x9_kQe.js")
    assert hashed.status_code == 200
    assert hashed.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert served.get("/favicon.svg").headers["cache-control"] == "no-cache"


def test_without_a_build_pages_explain_how_to_build(engine, tmp_path):
    with TestClient(make_app(engine, frontend_dist=tmp_path / "missing")) as client:
        response = client.get("/organizations")
    assert response.status_code == 404
    assert "npm run build" in response.json()["detail"]
