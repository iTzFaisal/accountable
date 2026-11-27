"""Pydantic request models and validation for the Accountable API.

Who added or changed a record comes from the token, never the request, so
``added_by`` and ``changed_by`` are accepted and thrown away (SI3).
"""

from __future__ import annotations

import re
from datetime import UTC, date, datetime
from typing import Any, Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_NAME = "name"


def _clean_optional(value: str | None, limit: int) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > limit:
        raise ValueError(f"Keep this to {limit} characters or fewer.")
    return cleaned


def _clean_name(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Enter a name.")
    if len(cleaned) > 120:
        raise ValueError("Keep the name to 120 characters or fewer.")
    return cleaned


def normalize_website(value: str | None) -> str | None:
    """Trim a website and give it ``https://`` when no scheme was typed."""
    cleaned = _clean_optional(value, 200)
    if cleaned is None:
        return None
    candidate = cleaned if "://" in cleaned else f"https://{cleaned}"
    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Enter a valid website address.")
    if " " in cleaned:
        raise ValueError("Enter a valid website address.")
    return candidate


def normalize_email(value: str | None) -> str | None:
    cleaned = _clean_optional(value, 254)
    if cleaned is None:
        return None
    if not _EMAIL.match(cleaned):
        raise ValueError("Enter a valid email address.")
    return cleaned


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class _RecordModel(_Model):
    """A record the person saves. The server decides who added and changed it."""

    added_by: Any = Field(default=None, exclude=True)
    changed_by: Any = Field(default=None, exclude=True)


def utc_moment(value: datetime | None) -> datetime | None:
    """A time must say its offset; any offset is converted to UTC (BR18)."""
    if value is None:
        return None
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("Include the timezone offset, such as Z or +05:30.")
    return value.astimezone(UTC)


class OrganizationCreate(_RecordModel):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("website")
    @classmethod
    def _website(cls, value: str | None) -> str | None:
        return normalize_website(value)

    @field_validator("industry")
    @classmethod
    def _industry(cls, value: str | None) -> str | None:
        return _clean_optional(value, 80)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_optional(value, 2000)


class OrganizationPatch(_RecordModel):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Enter a name.")
        return _clean_name(value)

    @field_validator("website")
    @classmethod
    def _website(cls, value: str | None) -> str | None:
        return normalize_website(value)

    @field_validator("industry")
    @classmethod
    def _industry(cls, value: str | None) -> str | None:
        return _clean_optional(value, 80)

    @field_validator("notes")
    @classmethod
    def _notes(cls, value: str | None) -> str | None:
        return _clean_optional(value, 2000)


class ContactCreate(_RecordModel):
    name: str
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: ContactStatus = "lead"

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str | None) -> str | None:
        return normalize_email(value)

    @field_validator("phone")
    @classmethod
    def _phone(cls, value: str | None) -> str | None:
        return _clean_optional(value, 40)

    @field_validator("job_title")
    @classmethod
    def _job_title(cls, value: str | None) -> str | None:
        return _clean_optional(value, 120)


class ContactPatch(_RecordModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: ContactStatus | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Enter a name.")
        return _clean_name(value)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str | None) -> str | None:
        return normalize_email(value)

    @field_validator("phone")
    @classmethod
    def _phone(cls, value: str | None) -> str | None:
        return _clean_optional(value, 40)

    @field_validator("job_title")
    @classmethod
    def _job_title(cls, value: str | None) -> str | None:
        return _clean_optional(value, 120)


class DealCreate(_RecordModel):
    name: str
    organization_id: int
    main_contact_id: int | None = None
    stage: Stage = "new"
    value_cents: int = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        return _clean_name(value)


class DealPatch(_RecordModel):
    name: str | None = None
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Enter a name.")
        return _clean_name(value)


class DealMove(_Model):
    stage: Stage
    position: int = Field(ge=0)


class ActivityCreate(_RecordModel):
    type: ActivityType = "note"
    description: str
    occurred_at: datetime
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @field_validator("occurred_at")
    @classmethod
    def _occurred_at(cls, value: datetime) -> datetime | None:
        return utc_moment(value)

    @field_validator("description")
    @classmethod
    def _description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Enter a description.")
        if len(cleaned) > 2000:
            raise ValueError("Keep the description to 2000 characters or fewer.")
        return cleaned


class ActivityPatch(_RecordModel):
    type: ActivityType | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None

    @field_validator("occurred_at")
    @classmethod
    def _occurred_at(cls, value: datetime | None) -> datetime | None:
        return utc_moment(value)

    @field_validator("description")
    @classmethod
    def _description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Enter a description.")
        if len(cleaned) > 2000:
            raise ValueError("Keep the description to 2000 characters or fewer.")
        return cleaned
