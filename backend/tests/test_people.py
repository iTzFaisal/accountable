"""Names and initials from emails, and each person's row (BR20, SI8)."""

from __future__ import annotations

import pytest
import tokens
from app.auth import Person
from app.schema import people
from app.services.people import display_name, initials
from sqlalchemy import select


@pytest.mark.parametrize(
    ("email", "name", "letters"),
    [
        ("priya.shah@acme.test", "Priya Shah", "PS"),
        ("priya@acme.test", "Priya", "P"),
        ("p.q.r@acme.test", "P Q R", "PR"),
        ("priya+crm@acme.test", "Priya", "P"),
        ("mary-jane_o.neil@acme.test", "Mary Jane O Neil", "MN"),
        ("PRIYA.SHAH@acme.test", "Priya Shah", "PS"),
        ("+x@acme.test", "+x@acme.test", "X"),
    ],
)
def test_names_and_initials_come_from_the_email(email, name, letters):
    assert display_name("someone", email) == name
    assert initials("someone", email) == letters


def test_sample_data_reads_as_sample_data():
    assert display_name("sample-data", None) == "Sample data"


def _people(engine) -> list[tuple[str, str | None]]:
    with engine.connect() as connection:
        return [tuple(row) for row in connection.execute(select(people.c.id, people.c.email))]


def test_a_person_is_added_on_their_first_save(engine, client):
    client.get("/api/organizations")
    assert _people(engine) == []
    client.post("/api/organizations", json={"name": "Acme"})
    client.post("/api/organizations", json={"name": "Globex"})
    assert _people(engine) == [(tokens.PRIYA.id, tokens.PRIYA.email)]


def test_the_stored_email_follows_the_token(engine, client, client_as):
    client.post("/api/organizations", json={"name": "Acme"})
    renamed = Person(id=tokens.PRIYA.id, email="priya.patel@acme.test")
    with client_as(renamed) as renamed_client:
        organization = renamed_client.post("/api/organizations", json={"name": "Globex"}).json()
    assert _people(engine) == [(tokens.PRIYA.id, "priya.patel@acme.test")]
    assert organization["added_by"]["name"] == "Priya Patel"
