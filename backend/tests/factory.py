"""Insert the smallest rows a test needs, with UTC ``Z`` stamps, returning their ids."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.auth import Person
from app.clock import utc_text
from app.schema import activities, contacts, deals, organizations, people, stage_changes
from sqlalchemy import func, select

STAGE_DEFAULTS = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}


class Factory:
    def __init__(self, engine, now: datetime) -> None:
        self.engine = engine
        self.now = now

    @property
    def stamp(self) -> str:
        return utc_text(self.now)

    def _insert(self, table, values: dict[str, Any]) -> int:
        with self.engine.begin() as connection:
            result = connection.execute(table.insert().values(**values))
            return int(result.inserted_primary_key[0])

    def _record_stamps(self, values: dict[str, Any]) -> dict[str, Any]:
        added_by: Person | None = values.get("added_by")
        changed_by: Person | None = values.get("changed_by", added_by)
        for person in (added_by, changed_by):
            if person is not None:
                self.person(person)
        return {
            "created_at": values.get("created_at", self.stamp),
            "updated_at": values.get("updated_at", self.stamp),
            "added_by_id": added_by.id if added_by else None,
            "changed_by_id": changed_by.id if changed_by else None,
        }

    def person(self, person: Person) -> str:
        with self.engine.begin() as connection:
            exists = connection.execute(select(people.c.id).where(people.c.id == person.id)).first()
            if exists is None:
                connection.execute(people.insert().values(id=person.id, email=person.email))
        return person.id

    def org(self, name: str = "Acme", **values: Any) -> int:
        return self._insert(
            organizations,
            {
                "name": name,
                "website": values.get("website"),
                "industry": values.get("industry"),
                "notes": values.get("notes"),
                **self._record_stamps(values),
            },
        )

    def contact(
        self,
        name: str = "Alex Doe",
        organization_id: int | None = None,
        status: str = "lead",
        **values: Any,
    ) -> int:
        return self._insert(
            contacts,
            {
                "name": name,
                "email": values.get("email"),
                "phone": values.get("phone"),
                "job_title": values.get("job_title"),
                "organization_id": organization_id,
                "status": status,
                **self._record_stamps(values),
            },
        )

    def _next_position(self, stage: str) -> int:
        with self.engine.connect() as connection:
            highest = connection.execute(
                select(func.coalesce(func.max(deals.c.position), 0)).where(deals.c.stage == stage)
            ).scalar_one()
        return int(highest) + 1

    def deal(
        self,
        name: str = "Deal",
        organization_id: int = 1,
        stage: str = "new",
        value_cents: int = 1_000_00,
        probability: int | None = None,
        close_date: str = "2026-12-01",
        main_contact_id: int | None = None,
        position: int | None = None,
        **values: Any,
    ) -> int:
        return self._insert(
            deals,
            {
                "name": name,
                "organization_id": organization_id,
                "main_contact_id": main_contact_id,
                "stage": stage,
                "value_cents": value_cents,
                "probability": (
                    probability if probability is not None else STAGE_DEFAULTS.get(stage, 0)
                ),
                "close_date": close_date,
                "position": position if position is not None else self._next_position(stage),
                **self._record_stamps(values),
            },
        )

    def activity(
        self,
        contact_id: int | None = None,
        deal_id: int | None = None,
        type: str = "note",
        description: str = "A note",
        occurred_at: datetime | None = None,
        follow_up_date: str | None = None,
        follow_up_done: bool = False,
        **values: Any,
    ) -> int:
        assert (contact_id is None) != (deal_id is None)
        moment = utc_text(occurred_at or self.now)
        stamps = self._record_stamps({"created_at": moment, "updated_at": moment, **values})
        return self._insert(
            activities,
            {
                "type": type,
                "description": description,
                "occurred_at": moment,
                "follow_up_date": follow_up_date,
                "follow_up_done": 1 if follow_up_done else 0,
                "contact_id": contact_id,
                "deal_id": deal_id,
                **stamps,
            },
        )

    def stage_change(
        self,
        deal_id: int,
        from_stage: str,
        to_stage: str,
        changed_at: datetime | None = None,
    ) -> int:
        return self._insert(
            stage_changes,
            {
                "deal_id": deal_id,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "changed_at": utc_text(changed_at or self.now),
            },
        )
