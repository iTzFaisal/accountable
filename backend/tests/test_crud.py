"""CRUD for organizations, contacts, deals and activities (G5, C2, DL2, A6)."""

from __future__ import annotations


def test_organization_crud_and_partial_patch(client):
    created = client.post(
        "/api/organizations",
        json={
            "name": "Northwind",
            "website": "northwind.example",
            "industry": "Logistics",
            "notes": "Line one\nLine two",
        },
    )
    assert created.status_code == 201
    organization = created.json()
    assert organization["website"] == "https://northwind.example"
    assert organization["notes"] == "Line one\nLine two"

    detail = client.get(f"/api/organizations/{organization['id']}").json()
    assert detail["contacts"] == []
    assert detail["deals"] == []

    patched = client.patch(
        f"/api/organizations/{organization['id']}",
        json={"industry": "Transport"},
    )
    assert patched.status_code == 200
    assert patched.json()["industry"] == "Transport"
    assert patched.json()["name"] == "Northwind"
    assert patched.json()["website"] == "https://northwind.example"

    cleared = client.patch(
        f"/api/organizations/{organization['id']}", json={"website": None}
    )
    assert cleared.json()["website"] is None
    assert cleared.json()["notes"] == "Line one\nLine two"

    assert client.delete(f"/api/organizations/{organization['id']}").status_code == 204
    assert client.get(f"/api/organizations/{organization['id']}").status_code == 404


def test_contact_defaults_to_lead_and_allows_no_organization(client):
    created = client.post(
        "/api/contacts",
        json={"name": "Priya Shah", "email": "priya@example.com"},
    )
    assert created.status_code == 201
    contact = created.json()
    assert contact["status"] == "lead"
    assert contact["organization"] is None

    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization"] is None
    assert detail["deals_led"] == []
    assert detail["timeline"] == []


def test_contact_with_organization_and_status(client):
    organization = client.post(
        "/api/organizations", json={"name": "Contoso"}
    ).json()
    created = client.post(
        "/api/contacts",
        json={
            "name": "Marcus Lee",
            "organization_id": organization["id"],
            "status": "customer",
            "job_title": "Buyer",
        },
    )
    assert created.status_code == 201
    contact = created.json()
    assert contact["organization"] == {
        "id": organization["id"],
        "name": "Contoso",
    }
    assert contact["status"] == "customer"

    patched = client.patch(
        f"/api/contacts/{contact['id']}", json={"phone": "+1 555 0100"}
    )
    assert patched.json()["phone"] == "+1 555 0100"
    assert patched.json()["name"] == "Marcus Lee"
    assert patched.json()["status"] == "customer"

    unlinked = client.patch(
        f"/api/contacts/{contact['id']}", json={"organization_id": None}
    )
    assert unlinked.json()["organization"] is None


def test_deal_crud_and_optional_main_contact(client):
    organization = client.post("/api/organizations", json={"name": "Fabrikam"}).json()
    contact = client.post(
        "/api/contacts",
        json={"name": "Zara Khan", "organization_id": organization["id"]},
    ).json()
    created = client.post(
        "/api/deals",
        json={
            "name": "Website redesign",
            "organization_id": organization["id"],
            "stage": "proposal",
            "value_cents": 2_400_000,
            "probability": 50,
            "close_date": "2027-01-15",
        },
    )
    assert created.status_code == 201
    deal = created.json()
    assert deal["main_contact"] is None
    assert deal["stage_label"] == "Proposal"
    assert deal["expected_revenue_cents"] == 1_200_000
    assert deal["promoted_contact"] is None
    assert deal["position"] == 1

    detail = client.get(f"/api/deals/{deal['id']}").json()
    assert detail["timeline"] == []

    with_contact = client.patch(
        f"/api/deals/{deal['id']}", json={"main_contact_id": contact["id"]}
    )
    assert with_contact.json()["main_contact"] == {
        "id": contact["id"],
        "name": "Zara Khan",
    }
    cleared = client.patch(
        f"/api/deals/{deal['id']}", json={"main_contact_id": None}
    )
    assert cleared.json()["main_contact"] is None

    patched = client.patch(
        f"/api/deals/{deal['id']}",
        json={"value_cents": 2_500_000, "name": "Website rebuild"},
    )
    assert patched.json()["value_cents"] == 2_500_000
    assert patched.json()["name"] == "Website rebuild"
    assert patched.json()["probability"] == 50
    assert patched.json()["close_date"] == "2027-01-15"

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_activities_create_edit_delete_and_parent_is_fixed(client):
    contact = client.post("/api/contacts", json={"name": "Ava"}).json()
    organization = client.post("/api/organizations", json={"name": "Adatum"}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "CRM rollout",
            "organization_id": organization["id"],
            "stage": "qualified",
            "value_cents": 600000,
            "close_date": "2026-12-08",
        },
    ).json()

    contact_activity = client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={
            "type": "call",
            "description": "Discussed the pilot",
            "occurred_at": "2026-11-18T09:30:00",
            "follow_up_date": "2026-11-21",
        },
    )
    assert contact_activity.status_code == 201
    activity = contact_activity.json()
    assert activity["subject"] == {
        "type": "contact",
        "id": contact["id"],
        "name": "Ava",
    }
    assert activity["follow_up_done"] is False

    edited = client.patch(
        f"/api/activities/{activity['id']}",
        json={
            "type": "email",
            "description": "Sent the pilot summary",
            "occurred_at": "2026-11-18T10:00:00",
        },
    )
    assert edited.status_code == 200
    assert edited.json()["type"] == "email"
    assert edited.json()["description"] == "Sent the pilot summary"

    fixed_parent = client.patch(
        f"/api/activities/{activity['id']}",
        json={"deal_id": deal["id"]},
    )
    assert fixed_parent.status_code == 422

    deal_activity = client.post(
        f"/api/deals/{deal['id']}/activities",
        json={
            "type": "note",
            "description": "Stage note",
            "occurred_at": "2026-11-17T10:00:00",
        },
    )
    assert deal_activity.status_code == 201
    assert deal_activity.json()["subject"]["type"] == "deal"

    detail = client.get(f"/api/deals/{deal['id']}").json()
    assert [item["kind"] for item in detail["timeline"]] == ["activity"]

    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"] == []
    assert client.delete(f"/api/activities/{deal_activity.json()['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"] == []
