"""Validation rules and 422/400/404 mapping (spec 3.4)."""

from __future__ import annotations


def make_org(client, name="Validation Co"):
    return client.post("/api/organizations", json={"name": name}).json()


def make_contact(client, name="Val Person"):
    return client.post("/api/contacts", json={"name": name}).json()


def make_deal(client, org_id, **overrides):
    payload = {
        "name": "Validation deal",
        "organization_id": org_id,
        "stage": "new",
        "value_cents": 100000,
        "close_date": "2026-12-01",
    }
    payload.update(overrides)
    return client.post("/api/deals", json=payload)


def test_organization_required_trimmed_and_lengths(client):
    assert client.post("/api/organizations", json={}).status_code == 422
    assert client.post("/api/organizations", json={"name": "   "}).status_code == 422
    assert (
        client.post("/api/organizations", json={"name": "x" * 121}).status_code
        == 422
    )
    created = client.post("/api/organizations", json={"name": "  Acme  "})
    assert created.status_code == 201
    assert created.json()["name"] == "Acme"
    assert (
        client.post(
            "/api/organizations",
            json={"name": "Acme", "industry": "x" * 81},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/organizations",
            json={"name": "Acme", "notes": "x" * 2001},
        ).status_code
        == 422
    )


def test_website_normalisation_and_rejection(client):
    bare = client.post(
        "/api/organizations",
        json={"name": "Bare", "website": "bare.example"},
    )
    assert bare.status_code == 201
    assert bare.json()["website"] == "https://bare.example"

    secure = client.post(
        "/api/organizations",
        json={"name": "Secure", "website": "https://secure.example/path"},
    )
    assert secure.json()["website"] == "https://secure.example/path"

    for website in ("not a website", "ftp://files.example", "https://", "x" * 201):
        response = client.post(
            "/api/organizations", json={"name": "Bad", "website": website}
        )
        assert response.status_code == 422, website
        message = response.json()["detail"][0]["msg"]
        assert "website" in message.lower() or "200" in message


def test_email_and_contact_fields(client):
    assert client.post("/api/contacts", json={}).status_code == 422
    assert (
        client.post(
            "/api/contacts", json={"name": "A", "email": "not-an-email"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/contacts", json={"name": "A", "status": "prospect"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/contacts", json={"name": "A", "email": "x" * 250 + "@a.io"}
        ).status_code
        == 422
    )
    good = client.post(
        "/api/contacts",
        json={"name": "  Ada  ", "email": "ada@example.com", "phone": " 555 "},
    )
    assert good.status_code == 201
    assert good.json()["name"] == "Ada"
    assert good.json()["phone"] == "555"
    assert good.json()["status"] == "lead"


def test_deal_value_probability_date_and_links(client):
    organization = make_org(client)
    assert make_deal(client, organization["id"], value_cents=-1).status_code == 422
    assert make_deal(client, organization["id"], probability=101).status_code == 422
    assert make_deal(client, organization["id"], probability=-1).status_code == 422
    assert make_deal(client, organization["id"], close_date="not-a-date").status_code == 422
    assert make_deal(client, organization["id"], stage="somewhere").status_code == 422
    assert (
        client.post(
            "/api/deals",
            json={
                "name": "No org",
                "stage": "new",
                "value_cents": 1,
                "close_date": "2026-12-01",
            },
        ).status_code
        == 422
    )
    missing_org = make_deal(client, 9999)
    assert missing_org.status_code == 400
    assert missing_org.json()["detail"] == "Choose an organization."

    missing_contact = make_deal(client, organization["id"], main_contact_id=9999)
    assert missing_contact.status_code == 400


def test_zero_value_and_full_probability_are_valid(client):
    organization = make_org(client)
    zero = make_deal(client, organization["id"], value_cents=0)
    assert zero.status_code == 201
    assert zero.json()["value_cents"] == 0
    hundred = make_deal(client, organization["id"], probability=100)
    assert hundred.status_code == 201
    assert hundred.json()["probability"] == 100


def test_activity_validation(client):
    contact = make_contact(client)
    base = {"type": "note", "occurred_at": "2026-11-18T10:00:00"}
    assert (
        client.post(
            f"/api/contacts/{contact['id']}/activities",
            json={**base, "description": "   "},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/contacts/{contact['id']}/activities",
            json={"description": "x", "occurred_at": "yesterday"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/contacts/{contact['id']}/activities",
            json={**base, "description": "x", "follow_up_date": "not-a-date"},
        ).status_code
        == 422
    )
    good = client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={**base, "description": "  A real note  "},
    )
    assert good.status_code == 201
    assert good.json()["description"] == "A real note"


def test_follow_up_done_rules(client):
    contact = make_contact(client)
    no_date = client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={
            "type": "note",
            "description": "No date",
            "occurred_at": "2026-11-18T10:00:00",
            "follow_up_done": True,
        },
    )
    assert no_date.status_code == 400
    assert "follow-up date" in no_date.json()["detail"]

    created = client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={
            "type": "call",
            "description": "With date",
            "occurred_at": "2026-11-18T10:00:00",
            "follow_up_date": "2026-11-20",
            "follow_up_done": True,
        },
    )
    assert created.status_code == 201
    activity = created.json()
    assert activity["follow_up_done"] is True

    cleared = client.patch(
        f"/api/activities/{activity['id']}", json={"follow_up_date": None}
    )
    assert cleared.status_code == 200
    assert cleared.json()["follow_up_date"] is None
    assert cleared.json()["follow_up_done"] is False

    without_date = client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={
            "type": "note",
            "description": "Nothing due",
            "occurred_at": "2026-11-18T10:00:00",
        },
    ).json()
    assert (
        client.patch(
            f"/api/activities/{without_date['id']}", json={"follow_up_done": True}
        ).status_code
        == 400
    )


def test_unknown_records_are_404(client):
    assert client.get("/api/organizations/9999").status_code == 404
    assert client.patch("/api/organizations/9999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/9999").status_code == 404
    assert client.get("/api/contacts/9999").status_code == 404
    assert client.patch("/api/contacts/9999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/contacts/9999").status_code == 404
    assert client.get("/api/deals/9999").status_code == 404
    assert client.patch("/api/deals/9999", json={"name": "X"}).status_code == 404
    assert client.patch(
        "/api/deals/9999/move", json={"stage": "won", "position": 0}
    ).status_code == 404
    assert client.delete("/api/deals/9999").status_code == 404
    assert client.patch("/api/activities/9999", json={"description": "X"}).status_code == 404
    assert client.delete("/api/activities/9999").status_code == 404
    assert (
        client.post(
            "/api/contacts/9999/activities",
            json={
                "type": "note",
                "description": "Orphan",
                "occurred_at": "2026-11-18T10:00:00",
            },
        ).status_code
        == 404
    )


def test_422_versus_400(client):
    organization = make_org(client)
    # A field rule is 422; a broken domain rule is 400.
    assert make_deal(client, organization["id"], probability=101).status_code == 422
    assert make_deal(client, 99999).status_code == 400
    contact = make_contact(client)
    assert (
        client.patch(
            f"/api/activities/9999", json={"description": "x"}
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/contacts/{contact['id']}", json={"status": "nope"}
        ).status_code
        == 422
    )


def test_required_patch_fields_cannot_be_nulled(client):
    organization = make_org(client)
    contact = make_contact(client)
    assert (
        client.patch(
            f"/api/contacts/{contact['id']}", json={"status": None}
        ).status_code
        == 400
    )
    deal = make_deal(client, organization["id"]).json()
    assert (
        client.patch(
            f"/api/deals/{deal['id']}", json={"organization_id": None}
        ).status_code
        == 400
    )
