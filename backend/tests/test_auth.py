"""Every API route needs a verified Supabase token (SI1, SI3)."""

from __future__ import annotations

import pytest
import tokens
from app.auth import InvalidToken, JwksVerifier, KeysUnavailable
from conftest import headers_for, make_app
from fastapi.testclient import TestClient

# One request per route. Sign-in is checked before the body, so any body will do.
ROUTES = [
    ("GET", "/api/meta", None),
    ("GET", "/api/me", None),
    ("GET", "/api/search?q=north", None),
    ("GET", "/api/dashboard", None),
    ("GET", "/api/pipeline", None),
    ("GET", "/api/organizations", None),
    ("POST", "/api/organizations", {"name": "Acme"}),
    ("GET", "/api/organizations/1", None),
    ("PATCH", "/api/organizations/1", {"name": "Acme"}),
    ("GET", "/api/organizations/1/deletion", None),
    ("DELETE", "/api/organizations/1", None),
    ("GET", "/api/contacts", None),
    ("POST", "/api/contacts", {"name": "Alex"}),
    ("GET", "/api/contacts/1", None),
    ("PATCH", "/api/contacts/1", {"name": "Alex"}),
    ("GET", "/api/contacts/1/deletion", None),
    ("DELETE", "/api/contacts/1", None),
    ("POST", "/api/contacts/1/activities", {"description": "x"}),
    ("GET", "/api/deals", None),
    ("POST", "/api/deals", {"name": "D", "organization_id": 1, "value_cents": 0}),
    ("GET", "/api/deals/1", None),
    ("PATCH", "/api/deals/1", {"name": "D"}),
    ("PATCH", "/api/deals/1/move", {"stage": "won", "position": 0}),
    ("GET", "/api/deals/1/deletion", None),
    ("DELETE", "/api/deals/1", None),
    ("POST", "/api/deals/1/activities", {"description": "x"}),
    ("PATCH", "/api/activities/1", {"description": "x"}),
    ("DELETE", "/api/activities/1", None),
    ("GET", "/api/nowhere", None),
    ("POST", "/api/organizations/1/nowhere", {}),
]


def _send(client: TestClient, method: str, path: str, body, headers=None):
    return client.request(method, path, json=body, headers=headers or {})


def _assert_refused(response) -> None:
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Sign in to continue."}
    assert response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize(("method", "path", "body"), ROUTES)
def test_every_route_refuses_without_a_token(anonymous_client, method, path, body):
    _assert_refused(_send(anonymous_client, method, path, body, {"X-Timezone": "UTC"}))


@pytest.mark.parametrize("kind", sorted(tokens.REFUSED))
def test_every_route_refuses_a_bad_token(anonymous_client, kind):
    token = tokens.REFUSED[kind]()
    headers = {"Authorization": f"Bearer {token}", "X-Timezone": "UTC"}
    for method, path, body in ROUTES:
        _assert_refused(_send(anonymous_client, method, path, body, headers))


@pytest.mark.parametrize("value", ["", "Bearer", "Bearer ", "Basic abc", "Token abc", "abc"])
def test_malformed_authorization_headers_are_refused(anonymous_client, value):
    response = anonymous_client.get(
        "/api/meta", headers={"Authorization": value, "X-Timezone": "UTC"}
    )
    _assert_refused(response)


def test_a_valid_token_is_accepted(client):
    assert client.get("/api/meta").status_code == 200
    assert client.get("/api/nowhere").status_code == 404


def test_an_identity_in_the_request_changes_nothing(client):
    created = client.post(
        "/api/organizations?added_by=marcus",
        json={"name": "Acme", "added_by": {"id": tokens.MARCUS.id, "name": "Marcus Lee"}},
        headers={"X-User-Id": tokens.MARCUS.id, "X-Email": tokens.MARCUS.email},
    )
    assert created.status_code == 201
    assert created.json()["added_by"]["id"] == tokens.PRIYA.id
    me = client.get("/api/me", headers={"X-User-Id": tokens.MARCUS.id}).json()
    assert me["id"] == tokens.PRIYA.id


def test_unreachable_keys_with_nothing_cached_give_503(engine):
    def unreachable(_url):
        raise OSError("no route to host")

    verifier = JwksVerifier(tokens.SUPABASE_URL, fetch=unreachable)
    with TestClient(make_app(engine, verifier=verifier), headers=headers_for()) as client:
        response = client.get("/api/meta")
    assert response.status_code == 503
    assert response.json() == {"detail": "Sign-in can't be checked right now. Try again."}


class FakeKeys:
    """A JWKS endpoint that counts its calls and can go down."""

    def __init__(self) -> None:
        self.calls = 0
        self.reachable = True

    def __call__(self, _url):
        self.calls += 1
        if not self.reachable:
            raise OSError("down")
        return tokens.jwks()


class FakeClock:
    def __init__(self) -> None:
        self.seconds = 1000.0

    def __call__(self) -> float:
        return self.seconds


def _verifier() -> tuple[JwksVerifier, FakeKeys, FakeClock]:
    keys, clock = FakeKeys(), FakeClock()
    return JwksVerifier(tokens.SUPABASE_URL, fetch=keys, monotonic=clock), keys, clock


def test_cached_keys_keep_working_when_supabase_is_down():
    verifier, keys, clock = _verifier()
    assert verifier.verify(tokens.good()).id == tokens.PRIYA.id
    keys.reachable = False
    clock.seconds += 601
    assert verifier.verify(tokens.good()).email == tokens.PRIYA.email


def test_keys_are_cached_for_ten_minutes():
    verifier, keys, clock = _verifier()
    verifier.verify(tokens.good())
    clock.seconds += 599
    verifier.verify(tokens.good())
    assert keys.calls == 1
    clock.seconds += 1
    verifier.verify(tokens.good())
    assert keys.calls == 2


def test_an_unknown_key_id_refetches_at_most_once_in_30_seconds():
    verifier, keys, clock = _verifier()
    verifier.verify(tokens.good())
    for _ in range(3):
        with pytest.raises(InvalidToken):
            verifier.verify(tokens.unknown_key())
    assert keys.calls == 1  # the first fetch was under 30 seconds ago
    clock.seconds += 30
    with pytest.raises(InvalidToken):
        verifier.verify(tokens.unknown_key())
    assert keys.calls == 2


def test_no_keys_at_all_is_unavailable_not_invalid():
    verifier, keys, _clock = _verifier()
    keys.reachable = False
    with pytest.raises(KeysUnavailable):
        verifier.verify(tokens.good())


def test_sign_in_comes_before_a_bad_timezone_and_a_bad_body(anonymous_client):
    _assert_refused(anonymous_client.get("/api/meta", headers={"X-Timezone": "Mars/Base"}))
    _assert_refused(anonymous_client.post("/api/organizations", json={"name": ""}))
