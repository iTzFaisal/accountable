"""Dashboard KPIs, months, funnel, follow-ups and pipeline totals (D2-D8, P1/P3)."""

from __future__ import annotations

from datetime import datetime


def test_dashboard_kpis_months_and_funnel(client, factory, fixed_today):
    organization = factory.org("Numbers Co")
    customer = factory.contact("Customer", organization_id=organization, status="customer")

    # Won deals: two this month, one last month, one at the far edge.
    factory.deal(
        "Won A",
        organization_id=organization,
        stage="won",
        value_cents=100_000,
        close_date="2026-11-05",
        main_contact_id=customer,
    )
    factory.deal(
        "Won B",
        organization_id=organization,
        stage="won",
        value_cents=250_050,
        close_date="2026-11-18",
        main_contact_id=customer,
    )
    factory.deal(
        "Won last month",
        organization_id=organization,
        stage="won",
        value_cents=420_000,
        close_date="2026-10-12",
        main_contact_id=customer,
    )
    factory.deal(
        "Won December",
        organization_id=organization,
        stage="won",
        value_cents=50_000,
        close_date="2025-12-12",
        main_contact_id=customer,
    )
    factory.deal(
        "Too old",
        organization_id=organization,
        stage="won",
        value_cents=999_999,
        close_date="2024-11-12",
        main_contact_id=customer,
    )

    # Open pipeline: one deal at each open stage plus a zero-value New deal.
    factory.deal(
        "New deal",
        organization_id=organization,
        stage="new",
        value_cents=100_000,
        probability=10,
        close_date="2026-12-01",
    )
    factory.deal(
        "Qualified deal",
        organization_id=organization,
        stage="qualified",
        value_cents=200_000,
        probability=25,
        close_date="2026-12-02",
    )
    factory.deal(
        "Proposal deal",
        organization_id=organization,
        stage="proposal",
        value_cents=300_000,
        probability=50,
        close_date="2026-12-03",
    )
    factory.deal(
        "Negotiation deal",
        organization_id=organization,
        stage="negotiation",
        value_cents=400_000,
        probability=75,
        close_date="2026-12-04",
    )
    factory.deal(
        "Zero deal",
        organization_id=organization,
        stage="new",
        value_cents=0,
        probability=10,
        close_date="2026-12-05",
    )

    body = client.get("/api/dashboard").json()
    assert body["today"] == fixed_today.isoformat()
    assert body["kpis"] == {
        "revenue_won_this_month_cents": 350_050,
        "deals_won_this_month": 2,
        "open_pipeline_cents": 1_000_000,
        "expected_revenue_cents": 510_000,
    }

    assert len(body["months"]) == 12
    assert body["months"][0]["month"] == "2025-12"
    assert body["months"][0]["label"] == "Dec"
    assert body["months"][-1]["month"] == "2026-11"
    assert body["months"][-1]["label"] == "Nov"
    months = {entry["month"]: entry for entry in body["months"]}
    assert months["2025-12"] == {
        "month": "2025-12",
        "label": "Dec",
        "deals_won": 1,
        "revenue_cents": 50_000,
    }
    assert months["2026-10"]["revenue_cents"] == 420_000
    assert months["2026-10"]["deals_won"] == 1
    assert months["2026-11"]["revenue_cents"] == 350_050
    assert months["2026-11"]["deals_won"] == 2
    assert months["2026-09"]["deals_won"] == 0
    assert months["2026-09"]["revenue_cents"] == 0

    funnel = body["funnel"]
    assert [entry["stage"] for entry in funnel] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
    ]
    assert [(entry["deal_count"], entry["value_cents"]) for entry in funnel] == [
        (5, 1_000_000),
        (3, 900_000),
        (2, 700_000),
        (1, 400_000),
    ]


def test_dashboard_follow_up_window_and_subjects(client, factory, fixed_today):
    organization = factory.org()
    contact = factory.contact("Priya Shah", organization_id=organization)
    deal = factory.deal(
        "Contract renewal",
        organization_id=organization,
        stage="negotiation",
        close_date="2026-12-20",
    )
    factory.activity(
        contact_id=contact,
        type="call",
        description="Overdue call",
        occurred_at=datetime(2026, 11, 10, 10, 0),
        follow_up_date="2026-11-15",
    )
    factory.activity(
        contact_id=contact,
        type="email",
        description="Due today",
        occurred_at=datetime(2026, 11, 16, 10, 0),
        follow_up_date=fixed_today.isoformat(),
    )
    factory.activity(
        deal_id=deal,
        type="note",
        description="Day seven",
        occurred_at=datetime(2026, 11, 17, 10, 0),
        follow_up_date=(fixed_today.replace(day=25)).isoformat(),
    )
    factory.activity(
        deal_id=deal,
        type="note",
        description="Day eight",
        occurred_at=datetime(2026, 11, 17, 11, 0),
        follow_up_date=(fixed_today.replace(day=26)).isoformat(),
    )
    factory.activity(
        contact_id=contact,
        type="note",
        description="Already done",
        occurred_at=datetime(2026, 11, 17, 12, 0),
        follow_up_date=fixed_today.isoformat(),
        follow_up_done=True,
    )
    factory.activity(
        contact_id=contact,
        type="note",
        description="No follow-up",
        occurred_at=datetime(2026, 11, 17, 13, 0),
    )

    follow = client.get("/api/dashboard").json()["follow_ups"]
    assert [item["description"] for item in follow["overdue"]] == ["Overdue call"]
    assert follow["overdue"][0]["subject"] == {
        "type": "contact",
        "id": contact,
        "name": "Priya Shah",
    }
    assert follow["overdue"][0]["due_date"] == "2026-11-15"
    assert [item["description"] for item in follow["upcoming"]] == [
        "Due today",
        "Day seven",
    ]
    assert follow["upcoming"][1]["subject"] == {
        "type": "deal",
        "id": deal,
        "name": "Contract renewal",
    }

    # Marking done removes it without a reload of the database.
    activity = client.get(f"/api/deals/{deal}").json()["timeline"][0]
    day_seven = next(
        item for item in client.get(f"/api/deals/{deal}").json()["timeline"]
        if item["description"] == "Day seven"
    )
    client.patch(
        f"/api/activities/{day_seven['id']}", json={"follow_up_done": True}
    )
    follow = client.get("/api/dashboard").json()["follow_ups"]
    assert [item["description"] for item in follow["upcoming"]] == ["Due today"]


def test_dashboard_recent_events_and_ties(client, factory):
    organization = factory.org()
    contact = factory.contact("Recent", organization_id=organization)
    deal = factory.deal("Recent deal", organization_id=organization)
    for day in range(1, 11):
        factory.activity(
            contact_id=contact,
            description=f"Activity {day}",
            occurred_at=datetime(2026, 11, 5, 10, day),
        )
    factory.stage_change(
        deal, "new", "qualified", changed_at=datetime(2026, 11, 5, 11, 0)
    )
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 8
    assert recent[0]["kind"] == "stage_change"
    assert recent[0]["title"] == "Moved from New to Qualified"
    assert recent[0]["subject"] == {
        "type": "deal",
        "id": deal,
        "name": "Recent deal",
    }
    assert [item["description"] for item in recent[1:]] == [
        f"Activity {day}" for day in range(10, 3, -1)
    ]
    timestamps = [
        item.get("occurred_at") or item.get("changed_at") for item in recent
    ]
    assert timestamps == sorted(timestamps, reverse=True)


def test_dashboard_ties_favour_the_newer_id(client, factory):
    contact = factory.contact("Tie")
    moment = datetime(2026, 11, 18, 9, 0)
    ids = [
        factory.activity(
            contact_id=contact, description=f"Same time {index}", occurred_at=moment
        )
        for index in range(10)
    ]
    recent = client.get("/api/dashboard").json()["recent"]
    assert [item["id"] for item in recent] == list(reversed(ids))[:8]


def test_pipeline_six_columns_cards_and_totals(client, factory):
    organization = factory.org("Board Co")
    contact = factory.contact("Card Contact", organization_id=organization)
    new_one = factory.deal(
        "New one",
        organization_id=organization,
        stage="new",
        value_cents=100_000,
        probability=10,
        close_date="2026-12-01",
        position=1,
        main_contact_id=contact,
    )
    new_two = factory.deal(
        "New two",
        organization_id=organization,
        stage="new",
        value_cents=200_000,
        probability=10,
        close_date="2026-12-02",
        position=2,
    )
    won = factory.deal(
        "Won one",
        organization_id=organization,
        stage="won",
        value_cents=800_000,
        close_date="2026-10-01",
    )
    lost = factory.deal(
        "Lost one",
        organization_id=organization,
        stage="lost",
        value_cents=400_000,
        close_date="2026-09-01",
    )

    body = client.get("/api/pipeline").json()
    assert body["today"] == "2026-11-18"
    assert [column["stage"] for column in body["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert [column["is_open"] for column in body["columns"]] == [
        True,
        True,
        True,
        True,
        False,
        False,
    ]
    assert body["totals"] == {
        "open_value_cents": 300_000,
        "open_expected_cents": 30_000,
        "open_deals": 2,
    }

    new_column = body["columns"][0]
    assert [card["id"] for card in new_column["deals"]] == [new_one, new_two]
    assert [card["position"] for card in new_column["deals"]] == [1, 2]
    assert new_column["value_cents"] == 300_000
    assert new_column["expected_cents"] == 30_000
    assert new_column["deals"][0]["main_contact"] == {
        "id": contact,
        "name": "Card Contact",
    }

    won_column = body["columns"][4]
    assert won_column["deal_count"] == 1
    assert won_column["value_cents"] == 800_000
    assert won_column["deals"][0]["id"] == won
    lost_column = body["columns"][5]
    assert lost_column["deals"][0]["id"] == lost
    assert body["totals"]["open_deals"] == 2
