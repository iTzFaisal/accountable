"""Seed counts, distributions, determinism and reset (S1-S4, spec 3.9)."""

from __future__ import annotations

from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from app.clock import FixedClock
from app.db import create_schema, create_sqlite_engine
from app.main import create_app
from app.schema import activities, contacts, deals, organizations, stage_changes
from app.seed import build_seed, reset_database, seed_database


def _count(connection, table) -> int:
    return connection.execute(select(func.count()).select_from(table)).scalar_one()


def test_seed_exact_counts_and_distributions(seeded, fixed_today):
    with seeded.connect() as connection:
        assert _count(connection, organizations) == 20
        assert _count(connection, contacts) == 50
        assert _count(connection, deals) == 40
        assert _count(connection, activities) == 70
        assert _count(connection, stage_changes) == 80

        industries = connection.execute(
            select(func.count(func.distinct(organizations.c.industry)))
        ).scalar_one()
        assert industries == 8

        statuses = dict(
            connection.execute(
                select(contacts.c.status, func.count()).group_by(contacts.c.status)
            ).all()
        )
        assert statuses == {"lead": 14, "qualified": 14, "customer": 22}

        stages = dict(
            connection.execute(
                select(deals.c.stage, func.count()).group_by(deals.c.stage)
            ).all()
        )
        assert stages == {
            "new": 6,
            "qualified": 5,
            "proposal": 4,
            "negotiation": 4,
            "won": 13,
            "lost": 8,
        }

        types = dict(
            connection.execute(
                select(activities.c.type, func.count()).group_by(activities.c.type)
            ).all()
        )
        assert types == {"note": 30, "call": 22, "email": 18}

        contact_activities = connection.execute(
            select(func.count()).select_from(activities).where(
                activities.c.contact_id.is_not(None)
            )
        ).scalar_one()
        assert contact_activities == 30

        unlinked = connection.execute(
            select(func.count()).select_from(contacts).where(
                contacts.c.organization_id.is_(None)
            )
        ).scalar_one()
        assert unlinked == 8

        no_contacts = connection.execute(
            select(func.count())
            .select_from(organizations)
            .where(
                ~select(contacts.c.id)
                .where(contacts.c.organization_id == organizations.c.id)
                .exists()
            )
        ).scalar_one()
        assert no_contacts == 2

        no_deals = connection.execute(
            select(func.count())
            .select_from(organizations)
            .where(
                ~select(deals.c.id)
                .where(deals.c.organization_id == organizations.c.id)
                .exists()
            )
        ).scalar_one()
        assert no_deals == 1

        # Org sizes are 1-4 for every staffed organization.
        sizes = connection.execute(
            select(contacts.c.organization_id, func.count())
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
        ).all()
        assert all(1 <= count <= 4 for _, count in sizes)

        open_stages = ("new", "qualified", "proposal", "negotiation")
        late = connection.execute(
            select(func.count()).select_from(deals).where(
                deals.c.stage.in_(open_stages),
                deals.c.close_date < fixed_today.isoformat(),
            )
        ).scalar_one()
        assert late == 5

        closes_today = connection.execute(
            select(func.count()).select_from(deals).where(
                deals.c.stage.in_(open_stages),
                deals.c.close_date == fixed_today.isoformat(),
            )
        ).scalar_one()
        assert closes_today == 1

        open_no_contact = connection.execute(
            select(func.count()).select_from(deals).where(
                deals.c.stage.in_(open_stages), deals.c.main_contact_id.is_(None)
            )
        ).scalar_one()
        assert open_no_contact == 4

        open_zero = connection.execute(
            select(func.count()).select_from(deals).where(
                deals.c.stage.in_(open_stages), deals.c.value_cents == 0
            )
        ).scalar_one()
        assert open_zero == 2

        cross_org = connection.execute(
            select(func.count())
            .select_from(deals)
            .join(contacts, deals.c.main_contact_id == contacts.c.id)
            .where(contacts.c.organization_id != deals.c.organization_id)
        ).scalar_one()
        assert cross_org == 3

        won_bad_status = connection.execute(
            select(func.count())
            .select_from(deals)
            .join(contacts, deals.c.main_contact_id == contacts.c.id)
            .where(deals.c.stage == "won", contacts.c.status != "customer")
        ).scalar_one()
        assert won_bad_status == 0


def test_seed_close_dates_and_columns(seeded, fixed_today):
    with seeded.connect() as connection:
        won_dates = [
            row.close_date
            for row in connection.execute(
                select(deals.c.close_date).where(deals.c.stage == "won")
            ).all()
        ]
        assert max(won_dates) <= fixed_today.isoformat()

        current_month = [
            value
            for value in won_dates
            if value[:7] == fixed_today.strftime("%Y-%m")
        ]
        assert len(current_month) >= 2

        # At least one win in each of the last twelve calendar months.
        from app.seed import _add_months

        for offset in range(12):
            key = _add_months(fixed_today.replace(day=1), -offset).strftime("%Y-%m")
            assert any(value[:7] == key for value in won_dates), key

        lost_dates = [
            row.close_date
            for row in connection.execute(
                select(deals.c.close_date).where(deals.c.stage == "lost")
            ).all()
        ]
        assert max(lost_dates) <= fixed_today.isoformat()
        quarters = {
            (int(value[:4]), (int(value[5:7]) - 1) // 3 + 1) for value in lost_dates
        }
        assert len(quarters) >= 4

        for stage in ("won", "lost"):
            positions = connection.execute(
                select(deals.c.position, deals.c.close_date)
                .where(deals.c.stage == stage)
                .order_by(deals.c.position)
            ).all()
            assert [row.position for row in positions] == list(
                range(1, len(positions) + 1)
            )
            dates = [row.close_date for row in positions]
            assert dates == sorted(dates, reverse=True)


def test_seed_follow_up_windows(seeded, fixed_today):
    with seeded.connect() as connection:
        rows = connection.execute(
            select(activities.c.follow_up_date, activities.c.follow_up_done)
        ).all()
        overdue = upcoming = day8 = later = done = 0
        for row in rows:
            if row.follow_up_date is None:
                continue
            due = date.fromisoformat(row.follow_up_date)
            if row.follow_up_done:
                done += 1
            elif due < fixed_today:
                overdue += 1
            elif (due - fixed_today).days <= 7:
                upcoming += 1
            elif (due - fixed_today).days == 8:
                day8 += 1
            else:
                later += 1
        assert (overdue, upcoming, day8, later, done) == (7, 9, 1, 6, 20)


def test_seed_activity_and_stage_change_times(seeded, fixed_now, fixed_today):
    with seeded.connect() as connection:
        latest_activity = connection.execute(
            select(func.max(activities.c.occurred_at))
        ).scalar_one()
        assert latest_activity < fixed_now.isoformat(timespec="seconds")
        today_activity = connection.execute(
            select(func.count()).where(
                activities.c.occurred_at.like(f"{fixed_today.isoformat()}%")
            )
        ).scalar_one()
        assert today_activity == 4

        changes = connection.execute(
            select(stage_changes, deals.c.stage)
            .join(deals, stage_changes.c.deal_id == deals.c.id)
            .order_by(stage_changes.c.changed_at)
        ).all()
        assert len(changes) == 80
        assert all(
            row.changed_at < fixed_now.isoformat(timespec="seconds") for row in changes
        )
        by_deal: dict[int, list] = {}
        for row in changes:
            by_deal.setdefault(row.deal_id, []).append(row)
        for deal_id, rows in by_deal.items():
            current = rows[-1].to_stage
            assert current == rows[-1].stage
            signatures = {(row.from_stage, row.to_stage) for row in rows}
            assert all(a != b for a, b in signatures)

        new_deals = connection.execute(
            select(deals.c.id).where(deals.c.stage == "new")
        ).scalars().all()
        for deal_id in new_deals:
            assert deal_id not in by_deal

        recent = connection.execute(
            select(func.count()).where(
                stage_changes.c.changed_at
                >= (fixed_now - timedelta(days=2)).isoformat(timespec="seconds")
            )
        ).scalar_one()
        assert recent >= 2


def test_seed_is_deterministic_and_relative(fixed_now):
    first = build_seed(fixed_now)
    second = build_seed(fixed_now)
    assert first == second
    later = build_seed(fixed_now + timedelta(days=40))
    assert first != later
    assert later["deals"][0]["created_at"] != first["deals"][0]["created_at"]


def test_reset_works_from_absent_empty_partial_and_old_databases(tmp_path, fixed_now):
    # Absent file.
    path = tmp_path / "absent.db"
    engine = create_sqlite_engine(path)
    counts = reset_database(engine, fixed_now)
    assert counts["organizations"] == 20
    engine.dispose()

    # Empty file with no schema.
    path = tmp_path / "empty.db"
    engine = create_sqlite_engine(path)
    assert reset_database(engine, fixed_now)["deals"] == 40

    # Partial database: one table missing.
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE activities"))
    assert reset_database(engine, fixed_now)["activities"] == 70

    # Old database with an extra table and an old row.
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE legacy (id INTEGER PRIMARY KEY, note TEXT)"))
        connection.execute(text("INSERT INTO legacy (note) VALUES ('old')"))
    counts = reset_database(engine, fixed_now)
    assert counts["organizations"] == 20
    with engine.connect() as connection:
        assert _count(connection, organizations) == 20
    engine.dispose()


def test_startup_seeds_a_new_database_and_not_an_existing_empty_one(tmp_path, fixed_now):
    fresh_path = tmp_path / "fresh.db"
    app = create_app(
        db_path=fresh_path, clock=FixedClock(fixed_now), initialize=True
    )
    with TestClient(app) as client:
        assert client.get("/api/organizations").json()["total"] == 20

    # The same database is left alone on the next start.
    app = create_app(
        db_path=fresh_path, clock=FixedClock(fixed_now), initialize=True
    )
    with TestClient(app) as client:
        assert client.get("/api/organizations").json()["total"] == 20

    existing_path = tmp_path / "existing-empty.db"
    engine = create_sqlite_engine(existing_path)
    create_schema(engine)
    engine.dispose()
    app = create_app(
        db_path=existing_path, clock=FixedClock(fixed_now), initialize=True
    )
    with TestClient(app) as client:
        assert client.get("/api/organizations").json()["total"] == 0


def test_seed_can_fill_an_empty_schema_twice(seeded, fixed_now):
    # Seeding twice is not the startup path, but proves the rows are independent.
    seed_database(seeded, now=fixed_now)
    with seeded.connect() as connection:
        assert _count(connection, organizations) == 40
