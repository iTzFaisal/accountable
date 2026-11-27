"""The meta endpoint describes stages, statuses and today (BR1, /api/meta)."""

from __future__ import annotations

from conftest import headers_for


def test_meta_shape_and_values(client, fixed_today):
    body = client.get("/api/meta").json()
    assert body["today"] == fixed_today.isoformat()
    assert body["page_size"] == 20
    assert body["contact_statuses"] == ["lead", "qualified", "customer"]
    assert body["activity_types"] == ["note", "call", "email"]
    assert body["stages"] == [
        {
            "key": "new",
            "label": "New",
            "probability": 10,
            "is_open": True,
            "order": 1,
        },
        {
            "key": "qualified",
            "label": "Qualified",
            "probability": 25,
            "is_open": True,
            "order": 2,
        },
        {
            "key": "proposal",
            "label": "Proposal",
            "probability": 50,
            "is_open": True,
            "order": 3,
        },
        {
            "key": "negotiation",
            "label": "Negotiation",
            "probability": 75,
            "is_open": True,
            "order": 4,
        },
        {
            "key": "won",
            "label": "Won",
            "probability": 100,
            "is_open": False,
            "order": 5,
        },
        {
            "key": "lost",
            "label": "Lost",
            "probability": 0,
            "is_open": False,
            "order": 6,
        },
    ]


def test_meta_today_follows_the_browsers_timezone(client):
    # 12:00 UTC on the 18th is 01:00 on the 19th in Auckland.
    auckland = client.get("/api/meta", headers=headers_for(timezone="Pacific/Auckland"))
    honolulu = client.get("/api/meta", headers=headers_for(timezone="Pacific/Honolulu"))
    assert auckland.json()["today"] == "2026-11-19"
    assert honolulu.json()["today"] == "2026-11-18"
