"""Activities, follow-up semantics and timeline isolation (A1-A8, BR10)."""

from __future__ import annotations

from datetime import datetime


def create_contact(client, name):
    return client.post("/api/contacts", json={"name": name}).json()


def create_deal(client, name="Timeline deal", **overrides):
    organization = client.post("/api/organizations", json={"name": "Timeline Co"}).json()
    payload = {
        "name": name,
        "organization_id": organization["id"],
        "stage": "new",
        "value_cents": 1000,
        "close_date": "2026-12-01",
    }
    payload.update(overrides)
    return client.post("/api/deals", json=payload).json()


def log(client, parent_type, parent_id, description, when, **extra):
    payload = {
        "type": extra.pop("type", "note"),
        "description": description,
        "occurred_at": when,
    }
    payload.update(extra)
    return client.post(f"/api/{parent_type}s/{parent_id}/activities", json=payload)


def test_create_on_each_parent_and_edit_delete(client):
    contact = create_contact(client, "Priya")
    deal = create_deal(client)

    on_contact = log(client, "contact", contact["id"], "Contact call", "2026-11-18T09:00:00Z")
    assert on_contact.status_code == 201
    on_deal = log(client, "deal", deal["id"], "Deal email", "2026-11-18T09:30:00Z", type="email")
    assert on_deal.status_code == 201
    assert on_deal.json()["subject"] == {
        "type": "deal",
        "id": deal["id"],
        "name": "Timeline deal",
    }

    edited = client.patch(
        f"/api/activities/{on_deal.json()['id']}",
        json={"type": "call", "description": "Changed"},
    )
    assert edited.status_code == 200
    assert edited.json()["type"] == "call"

    assert client.delete(f"/api/activities/{on_contact.json()['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"] == []


def test_follow_up_done_from_the_edit_path(client):
    contact = create_contact(client, "Ava")
    activity = log(
        client,
        "contact",
        contact["id"],
        "Send quote",
        "2026-11-18T09:00:00Z",
        follow_up_date="2026-11-20",
    ).json()
    done = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}).json()
    assert done["follow_up_done"] is True
    assert done["follow_up_date"] == "2026-11-20"

    cleared = client.patch(
        f"/api/activities/{activity['id']}", json={"follow_up_date": None}
    ).json()
    assert cleared["follow_up_date"] is None
    assert cleared["follow_up_done"] is False


def test_contact_timeline_is_only_its_own_activities(client):
    first = create_contact(client, "First")
    second = create_contact(client, "Second")
    log(client, "contact", first["id"], "Older", "2026-11-10T10:00:00Z")
    log(client, "contact", first["id"], "Newer", "2026-11-12T10:00:00Z")
    log(client, "contact", second["id"], "Someone else's", "2026-11-13T10:00:00Z")

    first_timeline = client.get(f"/api/contacts/{first['id']}").json()["timeline"]
    assert [item["description"] for item in first_timeline] == ["Newer", "Older"]
    assert all(item["kind"] == "activity" for item in first_timeline)

    second_timeline = client.get(f"/api/contacts/{second['id']}").json()["timeline"]
    assert [item["description"] for item in second_timeline] == ["Someone else's"]


def test_contact_timeline_sorts_ties_by_id_newest_first(client):
    contact = create_contact(client, "Tie")
    first = log(client, "contact", contact["id"], "First", "2026-11-18T10:00:00Z").json()
    second = log(client, "contact", contact["id"], "Second", "2026-11-18T10:00:00Z").json()
    items = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert [item["id"] for item in items] == [second["id"], first["id"]]


def test_deal_timeline_merges_activities_and_stage_changes_newest_first(client):
    deal = create_deal(client)
    early = log(client, "deal", deal["id"], "Early call", "2026-11-10T10:00:00Z").json()
    late = log(
        client, "deal", deal["id"], "Late email", "2026-11-12T10:00:00Z", type="email"
    ).json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})

    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    kinds = [item["kind"] for item in timeline]
    assert kinds == ["stage_change", "activity", "activity"]
    assert timeline[1]["id"] == late["id"]
    assert timeline[2]["id"] == early["id"]
    assert timeline[0]["title"] == "Moved from New to Qualified"


def test_deal_timeline_isolated_from_other_records(client, factory):
    organization = factory.org()
    deal = factory.deal("Mine", organization_id=organization)
    other_deal = factory.deal("Other", organization_id=organization)
    contact = factory.contact("Someone", organization_id=organization)
    factory.activity(deal_id=deal, description="Mine only")
    factory.activity(deal_id=other_deal, description="Other deal")
    factory.activity(contact_id=contact, description="Contact only")

    timeline = client.get(f"/api/deals/{deal}").json()["timeline"]
    assert [item["description"] for item in timeline] == ["Mine only"]


def test_deal_timeline_tie_sorts_by_id_newest_first(client, factory):
    organization = factory.org()
    deal = factory.deal("Ties", organization_id=organization)
    for index in range(3):
        factory.activity(
            deal_id=deal,
            description=f"Activity {index}",
            occurred_at=datetime(2026, 11, 18, 10, 0),
        )
    # Four changes, only the last shares the activity timestamp.
    for index, (from_stage, to_stage) in enumerate(
        [
            ("new", "qualified"),
            ("qualified", "proposal"),
            ("proposal", "negotiation"),
            ("negotiation", "won"),
        ]
    ):
        factory.stage_change(
            deal,
            from_stage,
            to_stage,
            changed_at=(
                datetime(2026, 11, 18, 10, 0)
                if index == 3
                else datetime(2026, 11, 10 + index, 9, 0)
            ),
        )
    timeline = client.get(f"/api/deals/{deal}").json()["timeline"]
    top = timeline[:2]
    assert top[0]["kind"] == "stage_change"
    assert top[1]["kind"] == "activity"
    assert top[0]["id"] > top[1]["id"]


def test_stage_entries_are_not_activities(client):
    deal = create_deal(client)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    item = client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]
    assert item["kind"] == "stage_change"
    assert (
        client.patch(
            f"/api/activities/{item['id']}", json={"description": "Edited history"}
        ).status_code
        == 404
    )
    assert client.delete(f"/api/activities/{item['id']}").status_code == 404


def test_record_create_and_edit_add_no_timeline_entry(client):
    contact = create_contact(client, "No history")
    client.patch(f"/api/contacts/{contact['id']}", json={"job_title": "Director"})
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"] == []

    deal = create_deal(client)
    client.patch(f"/api/deals/{deal['id']}", json={"value_cents": 5000})
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"] == []
