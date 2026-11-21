"""Schema promises: foreign keys, checks, cascades and SET NULL (A6, spec 3.2)."""

from __future__ import annotations

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
import pytest

from app.schema import activities, contacts, deals, organizations, stage_changes


def test_foreign_keys_are_enabled_on_every_connection(engine):
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_activity_needs_exactly_one_parent(engine, factory):
    contact = factory.contact()
    deal = factory.deal(organization_id=factory.org())

    with pytest.raises(IntegrityError):
        with engine.begin() as connection:
            connection.execute(
                activities.insert().values(
                    type="note",
                    description="Two parents",
                    occurred_at="2026-11-18T10:00:00",
                    contact_id=contact,
                    deal_id=deal,
                    created_at="2026-11-18T10:00:00",
                    updated_at="2026-11-18T10:00:00",
                )
            )

    with pytest.raises(IntegrityError):
        with engine.begin() as connection:
            connection.execute(
                activities.insert().values(
                    type="note",
                    description="Nowhere",
                    occurred_at="2026-11-18T10:00:00",
                    created_at="2026-11-18T10:00:00",
                    updated_at="2026-11-18T10:00:00",
                )
            )


def test_deal_checks(engine, factory):
    organization = factory.org()
    for kwargs in (
        {"stage": "unknown"},
        {"value_cents": -1},
        {"probability": 101},
        {"probability": -1},
    ):
        with pytest.raises(IntegrityError):
            factory.deal(organization_id=organization, **kwargs)


def test_contact_status_and_name_checks(engine, factory):
    with pytest.raises(IntegrityError):
        factory.contact(status="prospect")
    with pytest.raises(IntegrityError):
        factory.contact(name="   ")


def test_stage_change_check(engine, factory):
    deal = factory.deal(organization_id=factory.org())
    with pytest.raises(IntegrityError):
        factory.stage_change(deal, "proposal", "proposal")
    with pytest.raises(IntegrityError):
        factory.stage_change(deal, "proposal", "nowhere")


def test_contact_delete_keeps_deals_and_clears_main_contact(engine, factory):
    organization = factory.org()
    contact = factory.contact(organization_id=organization)
    deal = factory.deal(organization_id=organization, main_contact_id=contact)
    factory.activity(contact_id=contact, description="Calls are history")

    with engine.begin() as connection:
        connection.execute(delete(contacts).where(contacts.c.id == contact))

    with engine.connect() as connection:
        row = connection.execute(
            select(deals.c.main_contact_id).where(deals.c.id == deal)
        ).one()
        assert row.main_contact_id is None
        assert (
            connection.execute(
                select(func.count()).select_from(activities).where(
                    activities.c.contact_id == contact
                )
            ).scalar_one()
            == 0
        )


def test_deal_delete_cascades_activities_and_stage_changes(engine, factory):
    organization = factory.org()
    deal = factory.deal(organization_id=organization)
    factory.activity(deal_id=deal)
    factory.stage_change(deal, "new", "qualified")
    factory.stage_change(deal, "qualified", "proposal")

    with engine.begin() as connection:
        connection.execute(delete(deals).where(deals.c.id == deal))

    with engine.connect() as connection:
        assert (
            connection.execute(
                select(func.count()).select_from(activities).where(
                    activities.c.deal_id == deal
                )
            ).scalar_one()
            == 0
        )
        assert (
            connection.execute(
                select(func.count()).select_from(stage_changes).where(
                    stage_changes.c.deal_id == deal
                )
            ).scalar_one()
            == 0
        )


def test_organization_delete_cascades_and_unlinks_external_deals(engine, factory):
    inside = factory.org("Inside")
    outside = factory.org("Outside")
    contact = factory.contact("Inside Person", organization_id=inside)
    inside_deal = factory.deal(
        "Inside deal", organization_id=inside, main_contact_id=contact
    )
    external_deal = factory.deal(
        "External deal", organization_id=outside, main_contact_id=contact
    )
    factory.activity(contact_id=contact)
    factory.activity(deal_id=inside_deal)
    factory.activity(deal_id=external_deal)
    factory.stage_change(inside_deal, "new", "qualified")
    factory.stage_change(external_deal, "new", "qualified")

    with engine.begin() as connection:
        connection.execute(delete(organizations).where(organizations.c.id == inside))

    with engine.connect() as connection:
        remaining_deals = connection.execute(select(deals.c.id, deals.c.main_contact_id)).all()
        assert [(row.id, row.main_contact_id) for row in remaining_deals] == [
            (external_deal, None)
        ]
        assert (
            connection.execute(select(func.count()).select_from(contacts)).scalar_one()
            == 0
        )
        assert (
            connection.execute(
                select(func.count()).select_from(activities)
            ).scalar_one()
            == 1
        )
        assert (
            connection.execute(
                select(func.count()).select_from(stage_changes)
            ).scalar_one()
            == 1
        )
