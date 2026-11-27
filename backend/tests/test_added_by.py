"""Who added each record and who last changed it (SI8, SI9, BR19)."""

from __future__ import annotations

from datetime import timedelta

import pytest
import tokens
from app.schema import activities, contacts, deals, organizations
from conftest import headers_for, make_app
from fastapi.testclient import TestClient
from sqlalchemy import select

PRIYA = {"id": tokens.PRIYA.id, "name": "Priya Shah"}
MARCUS = {"id": tokens.MARCUS.id, "name": "Marcus Lee"}


def _stored(engine, table, record_id: int) -> tuple[str | None, str | None, str]:
    with engine.connect() as connection:
        row = connection.execute(
            select(table.c.added_by_id, table.c.changed_by_id, table.c.updated_at).where(
                table.c.id == record_id
            )
        ).one()
    return row.added_by_id, row.changed_by_id, row.updated_at


def _records(client) -> dict[str, dict]:
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post(
        "/api/contacts", json={"name": "Alex Doe", "organization_id": organization["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Rollout",
            "organization_id": organization["id"],
            "main_contact_id": contact["id"],
            "value_cents": 1000,
            "close_date": "2026-12-01",
        },
    ).json()
    activity = client.post(
        f"/api/deals/{deal['id']}/activities",
        json={
            "description": "Call",
            "occurred_at": "2026-11-18T09:00:00Z",
            "follow_up_date": "2026-11-20",
        },
    ).json()
    return {"organization": organization, "contact": contact, "deal": deal, "activity": activity}


TABLES = {
    "organization": organizations,
    "contact": contacts,
    "deal": deals,
    "activity": activities,
}


def test_each_record_stores_and_returns_who_added_it(engine, client):
    records = _records(client)
    for kind, record in records.items():
        assert record["added_by"] == PRIYA, kind
        assert record["changed_by"] == PRIYA, kind
        assert _stored(engine, TABLES[kind], record["id"])[:2] == (PRIYA["id"], PRIYA["id"])


def test_detail_pages_and_timelines_carry_who_added_them(client):
    records = _records(client)
    organization = client.get(f"/api/organizations/{records['organization']['id']}").json()
    assert organization["added_by"] == PRIYA
    assert organization["deals"][0]["added_by"] == PRIYA
    contact = client.get(f"/api/contacts/{records['contact']['id']}").json()
    assert contact["added_by"] == PRIYA
    deal = client.get(f"/api/deals/{records['deal']['id']}").json()
    assert deal["added_by"] == PRIYA
    assert deal["timeline"][0]["added_by"] == PRIYA
    recent = client.get("/api/dashboard").json()["recent"]
    assert recent[0]["added_by"] == PRIYA


def test_an_edit_by_someone_else_changes_only_changed_by(engine, client, client_as, fixed_now):
    records = _records(client)
    later = make_app(engine, fixed_now + timedelta(hours=2))
    edits = {
        "organization": ("/api/organizations/{id}", {"name": "Acme Ltd"}),
        "contact": ("/api/contacts/{id}", {"job_title": "CTO"}),
        "deal": ("/api/deals/{id}", {"value_cents": 2000}),
        "activity": ("/api/activities/{id}", {"description": "Longer call"}),
    }
    with TestClient(later, headers=headers_for(tokens.MARCUS)) as marcus:
        for kind, (path, body) in edits.items():
            edited = marcus.patch(path.format(id=records[kind]["id"]), json=body).json()
            assert edited["added_by"] == PRIYA, kind
            assert edited["changed_by"] == MARCUS, kind
            assert edited["updated_at"] == "2026-11-18T14:00:00Z", kind


def _deal(client, organization_id: int, name: str, **values) -> dict:
    body = {
        "name": name,
        "organization_id": organization_id,
        "value_cents": 100,
        "close_date": "2026-12-01",
        **values,
    }
    return client.post("/api/deals", json=body).json()


@pytest.fixture
def board(client):
    """Three deals in New and one contact, all added by Priya."""
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()["id"]
    contact = client.post("/api/contacts", json={"name": "Alex Doe"}).json()["id"]
    first = _deal(client, organization, "First", main_contact_id=contact)
    second = _deal(client, organization, "Second")
    third = _deal(client, organization, "Third")
    return {"contact": contact, "deals": [first["id"], second["id"], third["id"]]}


def test_a_move_and_a_reorder_change_only_the_moved_deal(engine, client_as, board):
    first, second, third = board["deals"]
    with client_as(tokens.MARCUS) as marcus:
        marcus.patch(f"/api/deals/{third}/move", json={"stage": "new", "position": 0})
        assert _stored(engine, deals, third)[1] == MARCUS["id"]
        assert _stored(engine, deals, first)[1] == PRIYA["id"]  # renumbered only

        marcus.patch(f"/api/deals/{second}/move", json={"stage": "qualified", "position": 0})
        assert _stored(engine, deals, second)[1] == MARCUS["id"]
        assert _stored(engine, deals, first)[1] == PRIYA["id"]


def test_a_promotion_is_a_change_by_whoever_saved_the_deal(engine, client_as, board):
    first = board["deals"][0]
    with client_as(tokens.MARCUS) as marcus:
        moved = marcus.patch(f"/api/deals/{first}/move", json={"stage": "won", "position": 0})
    assert moved.json()["promoted_contact"]["id"] == board["contact"]
    assert _stored(engine, contacts, board["contact"])[:2] == (PRIYA["id"], MARCUS["id"])


def test_marking_a_follow_up_done_is_a_change(engine, client, client_as):
    activity = _records(client)["activity"]
    with client_as(tokens.MARCUS) as marcus:
        marcus.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True})
    assert _stored(engine, activities, activity["id"])[:2] == (PRIYA["id"], MARCUS["id"])


def test_losing_a_main_contact_changes_nobody(engine, client_as, board):
    first = board["deals"][0]
    before = _stored(engine, deals, first)
    with client_as(tokens.MARCUS) as marcus:
        assert marcus.delete(f"/api/contacts/{board['contact']}").status_code == 204
    assert _stored(engine, deals, first) == before


def test_an_empty_patch_changes_nobody(engine, client, client_as):
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()
    with client_as(tokens.MARCUS) as marcus:
        marcus.patch(f"/api/organizations/{organization['id']}", json={})
    assert _stored(engine, organizations, organization["id"])[1] == PRIYA["id"]


def test_added_by_sent_in_a_request_is_ignored(client):
    organization = client.post(
        "/api/organizations", json={"name": "Acme", "added_by": MARCUS, "changed_by": MARCUS}
    ).json()
    patched = client.patch(
        f"/api/organizations/{organization['id']}", json={"added_by": MARCUS}
    ).json()
    assert organization["added_by"] == PRIYA
    assert patched["added_by"] == PRIYA
    assert patched["changed_by"] == PRIYA


def test_records_from_before_sign_in_have_nobody(client, factory):
    organization = factory.org("Old")
    body = client.get(f"/api/organizations/{organization}").json()
    assert body["added_by"] is None
    assert body["changed_by"] is None


def test_no_other_persons_email_reaches_the_browser(client, client_as):
    with client_as(tokens.MARCUS) as marcus:
        records = _records(marcus)
    paths = [
        "/api/organizations",
        f"/api/organizations/{records['organization']['id']}",
        "/api/contacts",
        f"/api/contacts/{records['contact']['id']}",
        "/api/deals",
        f"/api/deals/{records['deal']['id']}",
        "/api/dashboard",
        "/api/pipeline",
        "/api/search?q=a",
        "/api/me",
    ]
    for path in paths:
        response = client.get(path)
        assert response.status_code == 200, path
        assert tokens.MARCUS.email not in response.text, path
