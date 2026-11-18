"""Pydantic request models and validation for the Accountable API."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Literal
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


class OrganizationCreate(_Model):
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


class OrganizationPatch(_Model):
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


class ContactCreate(_Model):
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


class ContactPatch(_Model):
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


class DealCreate(_Model):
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


class DealPatch(_Model):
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


class ActivityCreate(_Model):
    type: ActivityType = "note"
    description: str
    occurred_at: datetime
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @field_validator("description")
    @classmethod
    def _description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Enter a description.")
        if len(cleaned) > 2000:
            raise ValueError("Keep the description to 2000 characters or fewer.")
        return cleaned


class ActivityPatch(_Model):
    type: ActivityType | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None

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
