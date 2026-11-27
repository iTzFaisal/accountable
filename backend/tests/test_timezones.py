"""Today follows the browser's timezone, and every time is UTC (BR17, BR18, decision 10).

At 2026-11-18T12:00Z it is already 19 November in Auckland and still
18 November in Los Angeles, so the same instant gives two different todays.
"""

from __future__ import annotations

import pytest
from conftest import FIXED_NOW, headers_for, make_app
from fastapi.testclient import TestClient

AUCKLAND = "Pacific/Auckland"
LOS_ANGELES = "America/Los_Angeles"


@pytest.fixture
def in_zone(app):
    clients: list[TestClient] = []

    def build(zone: str) -> TestClient:
        test_client = TestClient(app, headers=headers_for(timezone=zone))
        clients.append(test_client)
        return test_client

    yield build
    for test_client in clients:
        test_client.close()


def test_today_differs_in_meta_pipeline_and_dashboard(in_zone):
    for path in ("/api/meta", "/api/pipeline", "/api/dashboard"):
        assert in_zone(AUCKLAND).get(path).json()["today"] == "2026-11-19", path
        assert in_zone(LOS_ANGELES).get(path).json()["today"] == "2026-11-18", path


def test_a_deal_closing_on_the_18th_is_late_only_in_auckland(in_zone, factory):
    deal = factory.deal(organization_id=factory.org(), close_date="2026-11-18")
    assert in_zone(AUCKLAND).get(f"/api/deals/{deal}").json()["is_late"] is True
    assert in_zone(LOS_ANGELES).get(f"/api/deals/{deal}").json()["is_late"] is False


def test_closing_a_deal_stamps_the_browsers_today(in_zone, factory):
    organization = factory.org()
    in_auckland = factory.deal("Auckland", organization_id=organization)
    in_los_angeles = factory.deal("Los Angeles", organization_id=organization)
    auckland = in_zone(AUCKLAND).patch(
        f"/api/deals/{in_auckland}/move", json={"stage": "won", "position": 0}
    )
    los_angeles = in_zone(LOS_ANGELES).patch(f"/api/deals/{in_los_angeles}", json={"stage": "won"})
    assert auckland.json()["close_date"] == "2026-11-19"
    assert los_angeles.json()["close_date"] == "2026-11-18"


def test_the_follow_up_window_follows_the_browsers_today(in_zone, factory):
    contact = factory.contact()
    factory.activity(contact_id=contact, description="Due on the 18th", follow_up_date="2026-11-18")
    factory.activity(contact_id=contact, description="Due on the 26th", follow_up_date="2026-11-26")

    def window(zone: str) -> tuple[list[str], list[str]]:
        follow_ups = in_zone(zone).get("/api/dashboard").json()["follow_ups"]
        return (
            [item["description"] for item in follow_ups["overdue"]],
            [item["description"] for item in follow_ups["upcoming"]],
        )

    assert window(AUCKLAND) == (["Due on the 18th"], ["Due on the 26th"])
    assert window(LOS_ANGELES) == ([], ["Due on the 18th"])


def test_the_dashboards_months_follow_the_browsers_today(engine):
    # The last instant of November in UTC is already December in Auckland.
    end_of_november = FIXED_NOW.replace(day=30, hour=23)
    app = make_app(engine, end_of_november)
    with TestClient(app, headers=headers_for(timezone=AUCKLAND)) as auckland:
        auckland_months = auckland.get("/api/dashboard").json()["months"]
    with TestClient(app, headers=headers_for(timezone=LOS_ANGELES)) as los_angeles:
        los_angeles_months = los_angeles.get("/api/dashboard").json()["months"]
    assert auckland_months[-1]["month"] == "2026-12"
    assert los_angeles_months[-1]["month"] == "2026-11"


@pytest.mark.parametrize("zone", [None, "", "Mars/Olympus_Mons", "../etc/passwd", "x" * 80])
def test_a_missing_or_unknown_timezone_is_refused(app, zone):
    headers = headers_for()
    if zone is None:
        del headers["X-Timezone"]
    else:
        headers["X-Timezone"] = zone
    with TestClient(app, headers=headers) as test_client:
        response = test_client.get("/api/meta")
    assert response.status_code == 400
    assert response.json() == {"detail": "Unknown timezone."}


def _log(client, occurred_at: str):
    contact = client.post("/api/contacts", json={"name": "Alex Doe"}).json()
    return client.post(
        f"/api/contacts/{contact['id']}/activities",
        json={"description": "Call", "occurred_at": occurred_at},
    )


def test_a_time_without_an_offset_is_refused(client):
    response = _log(client, "2026-11-18T10:00:00")
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"][-1] == "occurred_at"


def test_an_offset_is_stored_as_utc(client):
    response = _log(client, "2026-11-18T10:00:00+05:30")
    assert response.status_code == 201
    assert response.json()["occurred_at"] == "2026-11-18T04:30:00Z"


def test_new_records_are_stamped_in_utc(client):
    organization = client.post("/api/organizations", json={"name": "Acme"}).json()
    assert organization["created_at"] == "2026-11-18T12:00:00Z"
    assert organization["updated_at"] == "2026-11-18T12:00:00Z"
