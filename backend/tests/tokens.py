"""Made-up Supabase access tokens for the tests, signed with one key per test session.

The issuer is a loopback address nothing listens on: the tests' verifier reads
``jwks()`` directly, so no test ever fetches keys over the network.
"""

from __future__ import annotations

import base64
import json
import time
from typing import Any

import jwt
from app.auth import Person
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

SUPABASE_URL = "http://127.0.0.1:9"
ISSUER = f"{SUPABASE_URL}/auth/v1"
KEY_ID = "test-key"
PUBLISHABLE_KEY = "sb_publishable_test"

# One EC key for the whole session: generating keys per test would be slow.
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())

PRIYA = Person(id="5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", email="priya.shah@acme.test")
MARCUS = Person(id="b7d1f9a2-61c4-4b07-8e3d-90a4c2d8e511", email="marcus.lee@acme.test")


def jwks() -> dict[str, Any]:
    public = ECAlgorithm.to_jwk(SIGNING_KEY.public_key(), as_dict=True)
    return {"keys": [{**public, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}


def claims_for(person: Person, **overrides: Any) -> dict[str, Any]:
    now = int(time.time())
    claims: dict[str, Any] = {
        "iss": ISSUER,
        "aud": "authenticated",
        "role": "authenticated",
        "sub": person.id,
        "email": person.email,
        "iat": now,
        "exp": now + 3600,
        "is_anonymous": False,
    }
    claims.update(overrides)
    return {key: value for key, value in claims.items() if value is not None}


def mint(claims: dict[str, Any], key: Any = SIGNING_KEY, kid: str = KEY_ID) -> str:
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": kid})


def good(person: Person = PRIYA) -> str:
    return mint(claims_for(person))


def expired(person: Person = PRIYA) -> str:
    past = int(time.time()) - 7200
    return mint(claims_for(person, iat=past, exp=past + 3600))


def badly_signed(person: Person = PRIYA) -> str:
    return mint(claims_for(person), key=OTHER_KEY)


def _segment(value: dict[str, Any]) -> str:
    return base64.urlsafe_b64encode(json.dumps(value).encode()).rstrip(b"=").decode()


def unsigned(person: Person = PRIYA) -> str:
    """``alg: none`` with an empty signature."""
    header = {"alg": "none", "typ": "JWT", "kid": KEY_ID}
    return f"{_segment(header)}.{_segment(claims_for(person))}."


def symmetric(person: Person = PRIYA) -> str:
    """HS256, signed with the publishable key: the classic algorithm-confusion forgery."""
    return jwt.encode(
        claims_for(person), PUBLISHABLE_KEY * 2, algorithm="HS256", headers={"kid": KEY_ID}
    )


def other_issuer(person: Person = PRIYA) -> str:
    return mint(claims_for(person, iss="https://elsewhere.supabase.co/auth/v1"))


def other_audience(person: Person = PRIYA) -> str:
    return mint(claims_for(person, aud="anon"))


def anonymous(person: Person = PRIYA) -> str:
    return mint(claims_for(person, is_anonymous=True))


def without_email(person: Person = PRIYA) -> str:
    return mint(claims_for(person, email=None))


def unknown_key(person: Person = PRIYA) -> str:
    return mint(claims_for(person), kid="rotated-away")


REFUSED = {
    "expired": expired,
    "badly signed": badly_signed,
    "unsigned": unsigned,
    "HS256": symmetric,
    "another issuer": other_issuer,
    "another audience": other_audience,
    "anonymous": anonymous,
    "missing its email": without_email,
    "unknown key id": unknown_key,
}
