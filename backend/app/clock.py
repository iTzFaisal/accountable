"""The one clock the whole backend reads, and the time rules (BR17, BR18).

Times are stored and sent as UTC text ending in ``Z``, to the second, so they
sort as text on both databases. Today is never the server's: it is the date
now in the timezone the request names. Tests inject a fixed clock rather than
patching datetime.
"""

from __future__ import annotations

import os
from datetime import UTC, date, datetime, tzinfo
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


class Clock:
    """A real clock. ``now`` is UTC, truncated to whole seconds."""

    def now(self) -> datetime:
        return datetime.now(UTC).replace(microsecond=0)


class FixedClock(Clock):
    """A clock frozen at a known moment, for tests and the seed."""

    def __init__(self, moment: datetime) -> None:
        self._moment = as_utc(moment).replace(microsecond=0)

    def now(self) -> datetime:
        return self._moment


def as_utc(moment: datetime) -> datetime:
    """A moment in UTC. A naive one is taken to be UTC already."""
    if moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC)


def utc_text(moment: datetime) -> str:
    """``YYYY-MM-DDTHH:MM:SSZ``, the one stored and sent form of a time."""
    return as_utc(moment).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")


def timezone_named(name: str | None) -> ZoneInfo | None:
    """The IANA timezone with this name, or None when it isn't one."""
    if not name or len(name) > 64:
        return None
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return None


def today_in(moment: datetime, zone: tzinfo) -> date:
    return as_utc(moment).astimezone(zone).date()


def local_zone() -> tzinfo | None:
    """The computer's own timezone: ``TZ`` when it names one, else the system's rules."""
    return timezone_named(os.environ.get("TZ"))


def local_wall_time(moment: datetime) -> datetime:
    """A moment as the computer's own wall-clock time, with no offset."""
    zone = local_zone()
    local = as_utc(moment).astimezone(zone) if zone else as_utc(moment).astimezone()
    return local.replace(tzinfo=None)


def utc_from_local_wall_time(wall_time: datetime) -> datetime:
    """The UTC moment of a wall-clock time on this computer."""
    zone = local_zone()
    if zone:
        return wall_time.replace(tzinfo=zone).astimezone(UTC)
    # astimezone on a naive time applies the system's rules, DST included.
    return wall_time.astimezone(UTC)


def local_text_to_utc_text(value: str) -> str:
    """Convert a stored time with no offset, read in the computer's timezone, to UTC text.

    Used once, by the migration that upgrades a local database made before
    sign-in. Text that already has an offset is only normalised.
    """
    moment = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if moment.tzinfo is None:
        moment = utc_from_local_wall_time(moment)
    return utc_text(moment)
