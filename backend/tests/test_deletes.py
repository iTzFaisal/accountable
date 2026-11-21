"""Delete previews, cascades and external unlinks (BR11-BR13, O4, C4, DL7)."""

from __future__ import annotations

from sqlalchemy import func, select

from app.schema import activities, contacts, deals, organizations, stage_changes


def _count(engine, table, where=None) -> int:
    statement = select(func.count()).select_from(table)
    if where is not None:
        statement = statement.where(where)
    with engine.connect() as connection:
        return connection.execute(statement).scalar_one()


def test_organization_preview_delete_and_external_unlink(client, engine, factory):
    inside = factory.org("Inside")
    outside = factory.org("Outside")
    contact_a = factory.contact("Alice Inside", organization_id=inside)
    contact_b = factory.contact("Bob Inside", organization_id=inside)
    contact_c = factory.contact("Cara Outside", organization_id=outside)
    deal_one = factory.deal(
        "Inside one", organization_id=inside, main_contact_id=contact_a
    )
    deal_two = factory.deal(
        "Inside two", organization_id=inside, main_contact_id=contact_b
    )
    external = factory.deal(
        "External deal", organization_id=outside, main_contact_id=contact_a
    )
    untouched = factory.deal(
        "Untouched deal", organization_id=outside, main_contact_id=contact_c
    )
    factory.activity(contact_id=contact_a)
    factory.activity(contact_id=contact_b)
    factory.activity(deal_id=deal_one)
    factory.activity(deal_id=deal_two)
    factory.activity(deal_id=external)
    factory.activity(deal_id=untouched)
    factory.stage_change(deal_one, "new", "qualified")
    factory.stage_change(deal_two, "new", "qualified")
    factory.stage_change(external, "new", "qualified")

    preview = client.get(f"/api/organizations/{inside}/deletion")
    assert preview.status_code == 200
    body = preview.json()
    assert body["organization"] == {"id": inside, "name": "Inside"}
    assert body["contacts"] == 2
    assert body["deals"] == 2
    assert body["activities"] == 4
    assert body["unlinked_deals"] == [{"id": external, "name": "External deal"}]

    # Cancel changes nothing.
    assert client.get(f"/api/organizations/{inside}/deletion").json() == body
    assert _count(engine, organizations) == 2

    assert client.delete(f"/api/organizations/{inside}").status_code == 204

    with engine.connect() as connection:
        remaining = connection.execute(
            select(deals.c.id, deals.c.main_contact_id).order_by(deals.c.id)
        ).all()
        assert [(row.id, row.main_contact_id) for row in remaining] == [
            (external, None),
            (untouched, contact_c),
        ]
        assert connection.execute(
            select(func.count()).select_from(contacts)
        ).scalar_one() == 1
        assert connection.execute(
            select(func.count()).select_from(activities)
        ).scalar_one() == 2
        assert connection.execute(
            select(func.count()).select_from(stage_changes)
        ).scalar_one() == 1


def test_contact_preview_and_delete_keeps_deals(client, engine, factory):
    organization = factory.org()
    contact = factory.contact("Priya", organization_id=organization)
    other = factory.contact("Other", organization_id=organization)
    first = factory.deal(
        "Fleet upgrade", organization_id=organization, main_contact_id=contact
    )
    second = factory.deal(
        "Route planning", organization_id=organization, main_contact_id=contact
    )
    factory.activity(contact_id=contact)
    factory.activity(contact_id=contact)
    factory.activity(deal_id=first)
    factory.activity(contact_id=other)

    preview = client.get(f"/api/contacts/{contact}/deletion").json()
    assert preview["contact"] == {"id": contact, "name": "Priya"}
    assert preview["activities"] == 2
    assert preview["unlinked_deals"] == [
        {"id": first, "name": "Fleet upgrade"},
        {"id": second, "name": "Route planning"},
    ]
    assert preview["unlinked_deals"][0]["id"] == first

    assert client.delete(f"/api/contacts/{contact}").status_code == 204
    with engine.connect() as connection:
        rows = connection.execute(
            select(deals.c.id, deals.c.main_contact_id).order_by(deals.c.id)
        ).all()
        assert [(row.id, row.main_contact_id) for row in rows] == [
            (first, None),
            (second, None),
        ]
        assert connection.execute(
            select(func.count()).select_from(contacts)
        ).scalar_one() == 1
        assert connection.execute(
            select(func.count()).select_from(activities)
        ).scalar_one() == 2


def test_deal_preview_counts_only_activities(client, engine, factory):
    organization = factory.org()
    deal = factory.deal(organization_id=organization)
    factory.activity(deal_id=deal)
    factory.activity(deal_id=deal)
    factory.activity(deal_id=deal)
    factory.stage_change(deal, "new", "qualified")
    factory.stage_change(deal, "qualified", "proposal")

    preview = client.get(f"/api/deals/{deal}/deletion").json()
    assert preview["deal"]["id"] == deal
    assert preview["activities"] == 3
    assert set(preview["deal"]) >= {"id", "name", "stage", "value_cents"}

    assert client.delete(f"/api/deals/{deal}").status_code == 204
    assert _count(engine, activities) == 0
    assert _count(engine, stage_changes) == 0


def test_deleting_a_deal_renumbers_its_column(client, engine, factory):
    organization = factory.org()
    first = factory.deal("First", organization_id=organization, position=1)
    middle = factory.deal("Middle", organization_id=organization, position=2)
    last = factory.deal("Last", organization_id=organization, position=3)

    assert client.delete(f"/api/deals/{middle}").status_code == 204
    with engine.connect() as connection:
        rows = connection.execute(
            select(deals.c.id, deals.c.position).order_by(deals.c.position)
        ).all()
        assert [(row.id, row.position) for row in rows] == [
            (first, 1),
            (last, 2),
        ]


def test_deleting_a_contact_leaves_no_orphan_activities(client, engine, factory):
    contact = factory.contact()
    deal = factory.deal(organization_id=factory.org(), main_contact_id=contact)
    factory.activity(contact_id=contact, description="Contact note")
    factory.activity(deal_id=deal, description="Deal note")

    assert client.delete(f"/api/contacts/{contact}").status_code == 204
    with engine.connect() as connection:
        assert connection.execute(
            select(func.count()).select_from(activities)
        ).scalar_one() == 1
        assert connection.execute(
            select(activities.c.deal_id)
        ).scalar_one() == deal
        assert connection.execute(
            select(deals.c.main_contact_id)
        ).scalar_one() is None
