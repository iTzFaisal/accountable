"""The sign-in check on every API request (SI1, SI3).

The person always comes from a verified Supabase access token, never from the
request's body, query or other headers. Tokens and emails are never logged.
"""

from __future__ import annotations

import json
import threading
import time
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any, Protocol

import jwt
from fastapi import Depends, HTTPException, Request

ALGORITHMS = ("ES256", "RS256")
AUDIENCE = "authenticated"
KEYS_MAX_AGE_SECONDS = 600
UNKNOWN_KEY_REFETCH_SECONDS = 30
FETCH_TIMEOUT_SECONDS = 5

SIGN_IN_REQUIRED = "Sign in to continue."
CHECK_UNAVAILABLE = "Sign-in can't be checked right now. Try again."


@dataclass(frozen=True)
class Person:
    id: str
    email: str


class InvalidToken(Exception):
    """The token is missing, malformed, expired or not for this project."""


class KeysUnavailable(Exception):
    """The public keys can't be fetched and none are cached."""


class Verifier(Protocol):
    def verify(self, token: str) -> Person: ...


def fetch_json(url: str) -> dict[str, Any]:
    with urllib.request.urlopen(url, timeout=FETCH_TIMEOUT_SECONDS) as response:
        return json.load(response)


class JwksVerifier:
    """Checks tokens against the project's public keys, cached for at most 10 minutes.

    Sync endpoints run in a thread pool, so the cache sits behind a lock. An
    unknown key id fetches the keys again, but at most once every 30 seconds,
    so a stream of forged key ids can't hammer Supabase.
    """

    def __init__(
        self,
        supabase_url: str,
        fetch: Callable[[str], dict[str, Any]] = fetch_json,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self.issuer = f"{supabase_url.rstrip('/')}/auth/v1"
        self.jwks_url = f"{self.issuer}/.well-known/jwks.json"
        self._fetch = fetch
        self._monotonic = monotonic
        self._lock = threading.Lock()
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._attempted_at: float | None = None

    def verify(self, token: str) -> Person:
        algorithm, key_id = _header(token)
        key = self._key(key_id)
        if key.algorithm_name != algorithm:
            raise InvalidToken
        try:
            claims = jwt.decode(
                token,
                key.key,
                algorithms=[algorithm],
                audience=AUDIENCE,
                issuer=self.issuer,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        except jwt.PyJWTError as error:
            raise InvalidToken from error
        return _person(claims)

    def _key(self, key_id: str) -> jwt.PyJWK:
        with self._lock:
            if self._needs_refresh(key_id):
                self._refresh()
            if not self._keys:
                raise KeysUnavailable
            key = self._keys.get(key_id)
        if key is None:
            raise InvalidToken
        return key

    def _needs_refresh(self, key_id: str) -> bool:
        now = self._monotonic()
        recently_tried = (
            self._attempted_at is not None
            and now - self._attempted_at < UNKNOWN_KEY_REFETCH_SECONDS
        )
        if recently_tried:
            return False
        if self._fetched_at is None or key_id not in self._keys:
            return True
        return now - self._fetched_at >= KEYS_MAX_AGE_SECONDS

    def _refresh(self) -> None:
        """Fetch the keys. On failure the old keys, if any, stay in use."""
        self._attempted_at = self._monotonic()
        try:
            document = self._fetch(self.jwks_url)
            keys = {
                entry["kid"]: jwt.PyJWK(entry)
                for entry in document.get("keys", [])
                if entry.get("alg") in ALGORITHMS and entry.get("kid")
            }
        except Exception:  # any failure at all means the keys couldn't be fetched
            return
        self._keys = keys
        self._fetched_at = self._attempted_at


def _header(token: str) -> tuple[str, str]:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as error:
        raise InvalidToken from error
    algorithm = header.get("alg")
    key_id = header.get("kid")
    if algorithm not in ALGORITHMS or not isinstance(key_id, str):
        raise InvalidToken
    return algorithm, key_id


def _person(claims: dict[str, Any]) -> Person:
    subject = claims.get("sub")
    email = claims.get("email")
    if not isinstance(subject, str) or not subject:
        raise InvalidToken
    if not isinstance(email, str) or "@" not in email:
        raise InvalidToken
    if claims.get("is_anonymous") is True:
        raise InvalidToken
    return Person(id=subject, email=email.strip().lower())


def _bearer_token(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def _refused() -> HTTPException:
    return HTTPException(
        status_code=401, detail=SIGN_IN_REQUIRED, headers={"WWW-Authenticate": "Bearer"}
    )


def require_person(request: Request) -> Person:
    """The signed-in person, or 401; 503 when the keys can't be checked at all."""
    token = _bearer_token(request)
    if token is None:
        raise _refused()
    verifier: Verifier = request.app.state.verifier
    try:
        person = verifier.verify(token)
    except InvalidToken as error:
        raise _refused() from error
    except KeysUnavailable as error:
        raise HTTPException(status_code=503, detail=CHECK_UNAVAILABLE) from error
    request.state.person = person
    return person


CurrentPerson = Annotated[Person, Depends(require_person)]
