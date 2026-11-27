"""Search all records from the top bar (BR21, SR1, SR4)."""

from __future__ import annotations

import pytest
from app.services.search import contact_search, deal_search, organization_search
from sqlalchemy.dialects import postgresql


def _names(body: dict, group: str) -> list[str]:
    return [item["name"] for item in body[group]["items"]]


def _search(client, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def test_each_type_is_found_by_part_of_its_name_in_any_case(client, factory):
    organization = factory.org("Northwind Logistics", industry="Logistics")
    factory.contact("Ann Northcott", organization_id=organization)
    factory.deal("Northern rollout", organization_id=organization, stage="proposal")
    factory.org("Contoso")

    body = _search(client, "NORTH")
    assert _names(body, "organizations") == ["Northwind Logistics"]
    assert _names(body, "contacts") == ["Ann Northcott"]
    assert _names(body, "deals") == ["Northern rollout"]


def test_accents_are_ignored_in_case_too(client, factory):
    factory.org("Müller Bau")
    factory.org("Ærø Shipping")
    assert _names(_search(client, "MÜLLER"), "organizations") == ["Müller Bau"]
    assert _names(_search(client, "ærø"), "organizations") == ["Ærø Shipping"]


def test_percent_and_underscore_are_literal(client, factory):
    factory.org("100% Juice")
    factory.org("Snake_case Ltd")
    factory.org("Plain")
    assert _names(_search(client, "%"), "organizations") == ["100% Juice"]
    assert _names(_search(client, "_"), "organizations") == ["Snake_case Ltd"]


@pytest.mark.parametrize("q", ["", "   "])
def test_an_empty_search_finds_nothing(client, factory, q):
    factory.org("Acme")
    empty = {"items": [], "has_more": False}
    assert _search(client, q) == {"organizations": empty, "contacts": empty, "deals": empty}


def test_the_search_text_is_trimmed(client, factory):
    factory.org("Acme")
    assert _names(_search(client, "  acme  "), "organizations") == ["Acme"]


def test_a_search_over_120_characters_is_refused(client):
    assert client.get("/api/search", params={"q": "a" * 120}).status_code == 200
    assert client.get("/api/search", params={"q": "a" * 121}).status_code == 422


def test_each_group_has_at_most_five_and_says_when_there_are_more(client, factory):
    for index in range(6):
        factory.org(f"Acme {index}")
    for index in range(5):
        factory.contact(f"Acme person {index}")
    body = _search(client, "acme")
    assert len(body["organizations"]["items"]) == 5
    assert body["organizations"]["has_more"] is True
    assert len(body["contacts"]["items"]) == 5
    assert body["contacts"]["has_more"] is False


def test_names_that_start_with_the_text_come_first_then_binary_order_then_id(client, factory):
    for name in ("The Acme Shop", "acme two", "Acme One", "Zeta Acme"):
        factory.org(name)
    twin = factory.org("Acme One")
    body = _search(client, "acme")
    assert _names(body, "organizations") == [
        "Acme One",
        "Acme One",
        "acme two",
        "The Acme Shop",
        "Zeta Acme",
    ]
    assert body["organizations"]["items"][1]["id"] == twin


def test_detail_describes_each_type(client, factory):
    northwind = factory.org("Northwind", industry="Logistics")
    factory.org("Northless")
    factory.contact("North Person", organization_id=northwind)
    factory.contact("North Freelancer")
    factory.deal("North deal", organization_id=northwind, stage="proposal")

    body = _search(client, "north")
    organizations = {item["name"]: item["detail"] for item in body["organizations"]["items"]}
    contacts = {item["name"]: item["detail"] for item in body["contacts"]["items"]}
    assert organizations == {"Northwind": "Logistics", "Northless": None}
    assert contacts == {"North Person": "Northwind", "North Freelancer": None}
    assert body["deals"]["items"][0]["detail"] == "Northwind · Proposal"


@pytest.mark.parametrize("statement", [organization_search, contact_search, deal_search])
def test_postgres_lower_cases_and_sorts_in_binary_order(statement):
    sql = str(statement("acme").compile(dialect=postgresql.dialect()))
    assert "lower(" in sql
    assert "unicode_lower" not in sql
    assert 'COLLATE "C"' in sql
