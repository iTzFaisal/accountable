"""Migrations build exactly the schema, upgrade old databases and secure Postgres (H3)."""

from __future__ import annotations

import io

from alembic import command
from alembic.config import Config
from app.db import MIGRATIONS_DIR, create_sqlite_engine, initialize_database, migrate
from app.schema import metadata
from migration_helpers import make_pre_sign_in_database
from sqlalchemy import Engine, MetaData, Table, inspect, select, text


def _shape(engine: Engine, table: str) -> dict:
    inspector = inspect(engine)
    return {
        "columns": {
            column["name"]: (str(column["type"]), column["nullable"])
            for column in inspector.get_columns(table)
        },
        "primary_key": inspector.get_pk_constraint(table)["constrained_columns"],
        "foreign_keys": sorted(
            repr(
                (
                    key["constrained_columns"],
                    key["referred_table"],
                    key["referred_columns"],
                    (key.get("options") or {}).get("ondelete"),
                )
            )
            for key in inspector.get_foreign_keys(table)
        ),
        "indexes": sorted(
            repr((index["name"], index["column_names"])) for index in inspector.get_indexes(table)
        ),
        "checks": sorted(str(check["name"]) for check in inspector.get_check_constraints(table)),
    }


def test_an_empty_database_migrates_to_exactly_the_schema(tmp_path):
    migrated = create_sqlite_engine(tmp_path / "migrated.db")
    with migrated.begin() as connection:
        assert migrate(connection) is False
    expected = create_sqlite_engine(tmp_path / "expected.db")
    metadata.create_all(expected)

    tables = set(inspect(migrated).get_table_names())
    assert tables == set(metadata.tables) | {"alembic_version"}
    for table in metadata.tables:
        assert _shape(migrated, table) == _shape(expected, table), table


def test_a_pre_sign_in_database_is_stamped_and_upgraded(tmp_path, monkeypatch, fixed_now):
    monkeypatch.setenv("TZ", "America/New_York")
    engine = make_pre_sign_in_database(tmp_path / "old.db")
    stamp = "2026-11-18T09:30:00"  # 09:30 in New York, 14:30 UTC
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO organizations (name, created_at, updated_at) "
                "VALUES ('Old Co', :stamp, :stamp)"
            ),
            {"stamp": stamp},
        )
        connection.execute(
            text(
                "INSERT INTO contacts (name, status, organization_id, created_at, updated_at) "
                "VALUES ('Old Person', 'lead', 1, :stamp, :stamp)"
            ),
            {"stamp": stamp},
        )
        connection.execute(
            text(
                "INSERT INTO activities (type, description, occurred_at, follow_up_done, "
                "contact_id, created_at, updated_at) "
                "VALUES ('note', 'Old note', '2026-07-01T09:30:00', 0, 1, :stamp, :stamp)"
            ),
            {"stamp": stamp},
        )

    assert initialize_database(engine, fixed_now) is None

    with engine.connect() as connection:
        organization = connection.execute(text("SELECT * FROM organizations")).mappings().one()
        activity = connection.execute(text("SELECT * FROM activities")).mappings().one()
        version = connection.execute(text("SELECT version_num FROM alembic_version")).scalar()
    assert organization["created_at"] == "2026-11-18T14:30:00Z"
    assert organization["added_by_id"] is None
    assert organization["changed_by_id"] is None
    # Summer time: New York is four hours behind in July.
    assert activity["occurred_at"] == "2026-07-01T13:30:00Z"
    assert version == "0002_people_and_utc"


def test_upgrading_twice_converts_times_once(tmp_path):
    engine = make_pre_sign_in_database(tmp_path / "old.db")
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO organizations (name, created_at, updated_at) "
                "VALUES ('Old Co', '2026-11-18T09:30:00', '2026-11-18T09:30:00')"
            )
        )
    for _ in range(2):
        with engine.begin() as connection:
            migrate(connection)
    with engine.connect() as connection:
        stamp = connection.execute(text("SELECT created_at FROM organizations")).scalar()
    assert stamp == "2026-11-18T09:30:00Z"


def test_a_new_database_is_seeded_and_an_existing_empty_one_is_not(tmp_path, fixed_now):
    fresh = create_sqlite_engine(tmp_path / "fresh.db")
    counts = initialize_database(fresh, fixed_now)
    assert counts is not None and counts["organizations"] == 20

    empty = make_pre_sign_in_database(tmp_path / "empty.db")
    assert initialize_database(empty, fixed_now) is None
    with empty.connect() as connection:
        organizations = Table("organizations", MetaData(), autoload_with=connection)
        assert connection.execute(select(organizations)).all() == []


def _postgres_script() -> str:
    output = io.StringIO()
    config = Config(output_buffer=output)
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    config.attributes["dialect_name"] = "postgresql"
    command.upgrade(config, "head", sql=True)
    return output.getvalue()


def test_postgres_turns_on_row_level_security_for_every_table():
    script = _postgres_script()
    for table in [*metadata.tables, "alembic_version"]:
        assert f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY' in script, table
    assert "unicode_lower" not in script
