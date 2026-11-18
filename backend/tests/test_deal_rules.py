"""Deal rules BR2-BR8 at every entry point (spec 3.3)."""

from __future__ import annotations


def create_org(client, name="Rules Co"):
    return client.post("/api/organizations", json={"name": name}).json()


def create_contact(client, name="Rules Person", status="qualified", org=None):
    payload = {"name": name, "status": status}
    if org is not None:
        payload["organization_id"] = org
    return client.post("/api/contacts", json=payload).json()


def create_deal(client, organization_id, **overrides):
    payload = {
        "name": "Rule deal",
        "organization_id": organization_id,
        "stage": "new",
        "value_cents": 1_000_000,
        "close_date": "2027-01-15",
    }
    payload.update(overrides)
    return client.post("/api/deals", json=payload)


def get_contact(client, contact_id):
    return client.get(f"/api/contacts/{contact_id}").json()


def timeline(client, deal_id):
    return client.get(f"/api/deals/{deal_id}").json()["timeline"]


def test_new_deal_stage_probability_and_position(client):
    organization = create_org(client)
    first = create_deal(client, organization["id"]).json()
    assert first["stage"] == "new"
    assert first["probability"] == 10
    assert first["position"] == 1

    second = create_deal(client, organization["id"], name="Second").json()
    assert second["position"] == 2

    proposal = create_deal(
        client, organization["id"], name="Proposal", stage="proposal"
    ).json()
    assert proposal["probability"] == 50
    assert proposal["position"] == 1

    # A stage default is used when no probability is submitted.
    qualified = create_deal(
        client, organization["id"], name="Qualified", stage="qualified"
    ).json()
    assert qualified["probability"] == 25


def test_submitted_probability_wins_on_create(client):
    organization = create_org(client)
    deal = create_deal(
        client, organization["id"], stage="proposal", probability=37
    ).json()
    assert deal["probability"] == 37


def test_create_in_won_stamps_today_and_promotes(client, fixed_today):
    organization = create_org(client)
    contact = create_contact(client, "Winner", status="qualified")
    response = create_deal(
        client,
        organization["id"],
        stage="won",
        close_date="2027-06-01",
        main_contact_id=contact["id"],
    )
    assert response.status_code == 201
    deal = response.json()
    assert deal["stage"] == "won"
    assert deal["probability"] == 100
    assert deal["close_date"] == fixed_today.isoformat()
    assert deal["promoted_contact"] == {"id": contact["id"], "name": "Winner"}
    assert get_contact(client, contact["id"])["status"] == "customer"


def test_create_in_lost_keeps_submitted_probability_and_stamps_today(
    client, fixed_today
):
    organization = create_org(client)
    deal = create_deal(
        client,
        organization["id"],
        stage="lost",
        probability=40,
        close_date="2027-06-01",
    ).json()
    assert deal["probability"] == 40
    assert deal["close_date"] == fixed_today.isoformat()


def test_probability_follows_stage_and_manual_probability_is_kept(client):
    organization = create_org(client)
    deal = create_deal(client, organization["id"]).json()

    qualified = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "qualified"}
    ).json()
    assert qualified["probability"] == 25
    assert [item["kind"] for item in timeline(client, deal["id"])] == ["stage_change"]

    manual = client.patch(
        f"/api/deals/{deal['id']}",
        json={"stage": "proposal", "probability": 42},
    ).json()
    assert manual["probability"] == 42

    edited = client.patch(
        f"/api/deals/{deal['id']}", json={"value_cents": 2_000_000}
    ).json()
    assert edited["probability"] == 42
    assert edited["stage"] == "proposal"

    moved_stage = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "negotiation"}
    ).json()
    assert moved_stage["probability"] == 75

    # Reordering or other edits keep the manual probability.
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 33


def test_won_lost_close_date_stamping(client, fixed_today):
    organization = create_org(client)
    deal = create_deal(
        client, organization["id"], close_date="2027-01-15"
    ).json()

    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["close_date"] == fixed_today.isoformat()

    # Editing a closed deal without a stage change can change the date.
    edited = client.patch(
        f"/api/deals/{deal['id']}", json={"close_date": "2026-12-15"}
    ).json()
    assert edited["close_date"] == "2026-12-15"
    assert edited["stage"] == "won"

    # Won -> Lost stamps again.
    lost = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()
    assert lost["close_date"] == fixed_today.isoformat()

    # Lost -> Won stamps again.
    won_again = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won"}
    ).json()
    assert won_again["close_date"] == fixed_today.isoformat()

    # Moving out of a closed stage leaves the date alone.
    reopened = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "negotiation"}
    ).json()
    assert reopened["close_date"] == fixed_today.isoformat()
    assert reopened["stage"] == "negotiation"


def test_promotion_on_entering_won_and_not_on_unrelated_edits(client):
    organization = create_org(client)
    contact = create_contact(client, "Future Customer", status="qualified")
    deal = create_deal(
        client, organization["id"], main_contact_id=contact["id"]
    ).json()

    promoted = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won"}
    ).json()
    assert promoted["promoted_contact"] == {
        "id": contact["id"],
        "name": "Future Customer",
    }
    assert get_contact(client, contact["id"])["status"] == "customer"

    unrelated = client.patch(
        f"/api/deals/{deal['id']}", json={"value_cents": 2_000_000}
    ).json()
    assert unrelated["promoted_contact"] is None
    assert get_contact(client, contact["id"])["status"] == "customer"

    # Manual demotion is allowed, and unrelated edits do not re-promote.
    client.patch(f"/api/contacts/{contact['id']}", json={"status": "lead"})
    client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed won deal"})
    assert get_contact(client, contact["id"])["status"] == "lead"

    # A reorder within Won does not re-promote.
    client.patch(
        f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0}
    )
    assert get_contact(client, contact["id"])["status"] == "lead"

    # Changing an already-won deal's main contact promotes the new contact.
    replacement = create_contact(client, "Replacement", status="qualified")
    changed = client.patch(
        f"/api/deals/{deal['id']}", json={"main_contact_id": replacement["id"]}
    ).json()
    assert changed["promoted_contact"] == {
        "id": replacement["id"],
        "name": "Replacement",
    }
    assert get_contact(client, replacement["id"])["status"] == "customer"

    # Entering Won again after leaving it promotes again.
    client.patch(f"/api/contacts/{replacement['id']}", json={"status": "lead"})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert get_contact(client, replacement["id"])["status"] == "customer"


def test_late_flag_boundaries(client, fixed_today):
    organization = create_org(client)
    today = create_deal(
        client,
        organization["id"],
        name="Today",
        close_date=fixed_today.isoformat(),
    ).json()
    yesterday = create_deal(
        client,
        organization["id"],
        name="Yesterday",
        close_date=(fixed_today.replace(day=fixed_today.day - 1)).isoformat(),
    ).json()
    tomorrow = create_deal(
        client,
        organization["id"],
        name="Tomorrow",
        close_date=(fixed_today.replace(day=fixed_today.day + 1)).isoformat(),
    ).json()
    won = create_deal(
        client,
        organization["id"],
        name="Won late",
        stage="won",
        close_date=(fixed_today.replace(day=fixed_today.day - 1)).isoformat(),
    ).json()

    assert today["is_late"] is False
    assert yesterday["is_late"] is True
    assert tomorrow["is_late"] is False
    assert won["is_late"] is False


def test_expected_revenue_rounds_half_up(client):
    organization = create_org(client)
    half = create_deal(
        client, organization["id"], name="Half", value_cents=1, probability=50
    ).json()
    assert half["expected_revenue_cents"] == 1

    one_and_a_half = create_deal(
        client, organization["id"], name="1.5", value_cents=3, probability=50
    ).json()
    assert one_and_a_half["expected_revenue_cents"] == 2

    just_under = create_deal(
        client, organization["id"], name=".49", value_cents=99, probability=50
    ).json()
    assert just_under["expected_revenue_cents"] == 50

    exact = create_deal(
        client, organization["id"], name="Exact", value_cents=2_400_000, probability=50
    ).json()
    assert exact["expected_revenue_cents"] == 1_200_000


def test_cross_organization_main_contact_counts_for_the_deal_organization(client):
    first = create_org(client, "First org")
    second = create_org(client, "Second org")
    contact = create_contact(client, "Elsewhere", org=second["id"])
    deal = create_deal(
        client, first["id"], main_contact_id=contact["id"]
    ).json()
    assert deal["organization"]["id"] == first["id"]
    assert deal["main_contact"]["id"] == contact["id"]
    assert get_contact(client, contact["id"])["organization"]["id"] == second["id"]


def test_create_and_edit_add_no_timeline_entry(client):
    organization = create_org(client)
    deal = create_deal(client, organization["id"]).json()
    assert timeline(client, deal["id"]) == []
    client.patch(f"/api/deals/{deal['id']}", json={"name": "Edited"})
    assert timeline(client, deal["id"]) == []
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    items = timeline(client, deal["id"])
    assert len(items) == 1
    assert items[0]["title"] == "Moved from New to Qualified"
    assert items[0]["kind"] == "stage_change"
