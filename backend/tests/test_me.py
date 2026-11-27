"""The signed-in person (GET /api/me)."""

from __future__ import annotations

import tokens


def test_me_is_the_tokens_person(client):
    assert client.get("/api/me").json() == {
        "id": tokens.PRIYA.id,
        "email": "priya.shah@acme.test",
        "name": "Priya Shah",
        "initials": "PS",
    }


def test_me_is_another_person_with_their_token(client_as):
    with client_as(tokens.MARCUS) as marcus:
        body = marcus.get("/api/me").json()
    assert (body["id"], body["name"], body["initials"]) == (tokens.MARCUS.id, "Marcus Lee", "ML")
