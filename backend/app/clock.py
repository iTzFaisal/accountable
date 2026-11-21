"""The one clock the whole backend reads.

Dates and datetimes are local time without an offset: the server and the
browser run on the same machine, so this avoids timezone drift. Tests inject a
fixed clock rather than patching datetime.
"""

from __future__ import annotations

from datetime import date, datetime


class Clock:
    """A real clock. ``now`` is local time, truncated to whole seconds."""

    def now(self) -> datetime:
        return datetime.now().replace(microsecond=0)

    def today(self) -> date:
        return self.now().date()


class FixedClock(Clock):
    """A clock frozen at a known moment, for tests and the seed."""

    def __init__(self, moment: datetime) -> None:
        self._moment = moment.replace(microsecond=0)

    def now(self) -> datetime:
        return self._moment

    def today(self) -> date:
        return self._moment.date()
