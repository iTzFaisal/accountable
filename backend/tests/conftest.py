"""Shared backend fixtures: a fresh temp database, a fixed clock and factories."""

from __future__ import annotations

from datetime import date, datetime, time
from typing import Any

import pytest
from app.clock import FixedClock
from app.db import create_schema, create_sqlite_engine
from app.main import create_app
from app.schema import (
    activities,
    contacts,
    deals,
    organizations,
    stage_changes,
)
from app.seed import seed_database
from fastapi.testclient import TestClient
from sqlalchemy import func, select

FIXED_NOW = datetime(2026, 11, 18, 12, 0, 0)
FIXED_TODAY = date(2026, 11, 18)


class Factory:
    """Insert the smallest rows a test needs, returning their ids."""

    def __init__(self, engine, now: datetime) -> None:
        self.engine = engine
        self.now = now

    @property
    def stamp(self) -> str:
        return self.now.isoformat(timespec="seconds")

    def org(self, name: str = "Acme", **values: Any) -> int:
        payload = {
            "name": name,
            "website": values.get("website"),
            "industry": values.get("industry"),
            "notes": values.get("notes"),
            "created_at": values.get("created_at", self.stamp),
            "updated_at": values.get("updated_at", self.stamp),
        }
        with self.engine.begin() as connection:
            result = connection.execute(organizations.insert().values(**payload))
            return int(result.inserted_primary_key[0])

    def contact(
        self,
        name: str = "Alex Doe",
        organization_id: int | None = None,
        status: str = "lead",
        **values: Any,
    ) -> int:
        payload = {
            "name": name,
            "email": values.get("email"),
            "phone": values.get("phone"),
            "job_title": values.get("job_title"),
            "organization_id": organization_id,
            "status": status,
            "created_at": values.get("created_at", self.stamp),
            "updated_at": values.get("updated_at", self.stamp),
        }
        with self.engine.begin() as connection:
            result = connection.execute(contacts.insert().values(**payload))
            return int(result.inserted_primary_key[0])

    def deal(
        self,
        name: str = "Deal",
        organization_id: int = 1,
        stage: str = "new",
        value_cents: int = 1_000_00,
        probability: int | None = None,
        close_date: str = "2026-12-01",
        main_contact_id: int | None = None,
        position: int | None = None,
        **values: Any,
    ) -> int:
        defaults = {
            "new": 10,
            "qualified": 25,
            "proposal": 50,
            "negotiation": 75,
            "won": 100,
            "lost": 0,
        }
        with self.engine.begin() as connection:
            if position is None:
                position = (
                    connection.execute(
                        select(func.coalesce(func.max(deals.c.position), 0)).where(
                            deals.c.stage == stage
                        )
                    ).scalar_one()
                    + 1
                )
            result = connection.execute(
                deals.insert().values(
                    name=name,
                    organization_id=organization_id,
                    main_contact_id=main_contact_id,
                    stage=stage,
                    value_cents=value_cents,
                    probability=(
                        probability if probability is not None else defaults.get(stage, 0)
                    ),
                    close_date=close_date,
                    position=position,
                    created_at=values.get("created_at", self.stamp),
                    updated_at=values.get("updated_at", self.stamp),
                )
            )
            return int(result.inserted_primary_key[0])

    def activity(
        self,
        contact_id: int | None = None,
        deal_id: int | None = None,
        type: str = "note",
        description: str = "A note",
        occurred_at: datetime | None = None,
        follow_up_date: str | None = None,
        follow_up_done: bool = False,
    ) -> int:
        assert (contact_id is None) != (deal_id is None)
        moment = (occurred_at or self.now).isoformat(timespec="seconds")
        with self.engine.begin() as connection:
            result = connection.execute(
                activities.insert().values(
                    type=type,
                    description=description,
                    occurred_at=moment,
                    follow_up_date=follow_up_date,
                    follow_up_done=1 if follow_up_done else 0,
                    contact_id=contact_id,
                    deal_id=deal_id,
                    created_at=moment,
                    updated_at=moment,
                )
            )
            return int(result.inserted_primary_key[0])

    def stage_change(
        self,
        deal_id: int,
        from_stage: str,
        to_stage: str,
        changed_at: datetime | None = None,
    ) -> int:
        moment = (changed_at or self.now).isoformat(timespec="seconds")
        with self.engine.begin() as connection:
            result = connection.execute(
                stage_changes.insert().values(
                    deal_id=deal_id,
                    from_stage=from_stage,
                    to_stage=to_stage,
                    changed_at=moment,
                )
            )
            return int(result.inserted_primary_key[0])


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
def client(engine, fixed_now):
    app = create_app(engine=engine, clock=FixedClock(fixed_now), initialize=False)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def seeded(engine, fixed_now):
    seed_database(engine, now=fixed_now)
    return engine


@pytest.fixture
def seeded_client(seeded, fixed_now):
    app = create_app(engine=seeded, clock=FixedClock(fixed_now), initialize=False)
    with TestClient(app) as test_client:
        yield test_client


def at(hour: int, minute: int = 0) -> datetime:
    return datetime.combine(FIXED_TODAY, time(hour, minute))
