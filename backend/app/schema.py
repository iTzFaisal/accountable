"""SQLAlchemy Core tables for Accountable (spec 3.2).

Foreign keys, checks and indexes live in the database so the cascade and
``SET NULL`` promises are real behaviour, not only application code.
"""

from __future__ import annotations

from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
)

metadata = MetaData()

# The sample data's own person (S5, BR20).
SAMPLE_DATA_PERSON_ID = "sample-data"

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STAGE_LIST = ",".join(f"'{stage}'" for stage in STAGES)
STATUSES = ("lead", "qualified", "customer")
STATUS_LIST = ",".join(f"'{status}'" for status in STATUSES)
ACTIVITY_TYPES = ("note", "call", "email")
TYPE_LIST = ",".join(f"'{kind}'" for kind in ACTIVITY_TYPES)

people = Table(
    "people",
    metadata,
    Column("id", Text, primary_key=True),
    Column("email", Text),
)


def _person_columns() -> list[Column]:
    """Who added a record and who last changed it (SI8, BR19)."""
    return [
        Column("added_by_id", Text, ForeignKey("people.id")),
        Column("changed_by_id", Text, ForeignKey("people.id")),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    *_person_columns(),
    CheckConstraint("length(trim(name)) BETWEEN 1 AND 120", name="ck_organizations_name"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
    ),
    Column("status", Text, nullable=False, server_default="lead"),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    *_person_columns(),
    CheckConstraint("length(trim(name)) BETWEEN 1 AND 120", name="ck_contacts_name"),
    CheckConstraint(f"status IN ({STATUS_LIST})", name="ck_contacts_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    ),
    Column(
        "main_contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
    ),
    Column("stage", Text, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Text, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    *_person_columns(),
    CheckConstraint("length(trim(name)) BETWEEN 1 AND 120", name="ck_deals_name"),
    CheckConstraint(f"stage IN ({STAGE_LIST})", name="ck_deals_stage"),
    CheckConstraint("value_cents >= 0", name="ck_deals_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    CheckConstraint("position >= 1", name="ck_deals_position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", Text, nullable=False),
    Column("follow_up_date", Text),
    Column("follow_up_done", Integer, nullable=False, server_default="0"),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="CASCADE"),
    ),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
    ),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    *_person_columns(),
    CheckConstraint(f"type IN ({TYPE_LIST})", name="ck_activities_type"),
    CheckConstraint(
        "length(trim(description)) BETWEEN 1 AND 2000",
        name="ck_activities_description",
    ),
    CheckConstraint(
        "(contact_id IS NULL) != (deal_id IS NULL)",
        name="ck_activities_one_parent",
    ),
    CheckConstraint("follow_up_done IN (0, 1)", name="ck_activities_follow_up_done"),
    CheckConstraint(
        "follow_up_date IS NOT NULL OR follow_up_done = 0",
        name="ck_activities_done_needs_date",
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
    ),
    Column("from_stage", Text, nullable=False),
    Column("to_stage", Text, nullable=False),
    Column("changed_at", Text, nullable=False),
    CheckConstraint(f"from_stage IN ({STAGE_LIST})", name="ck_changes_from"),
    CheckConstraint(f"to_stage IN ({STAGE_LIST})", name="ck_changes_to"),
    CheckConstraint("from_stage != to_stage", name="ck_changes_different"),
)

Index("ix_contacts_organization_id", contacts.c.organization_id)
Index("ix_contacts_status", contacts.c.status)
Index("ix_deals_organization_id", deals.c.organization_id)
Index("ix_deals_main_contact_id", deals.c.main_contact_id)
Index("ix_deals_stage", deals.c.stage)
Index("ix_deals_close_date", deals.c.close_date)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_activities_contact_id", activities.c.contact_id)
Index("ix_activities_deal_id", activities.c.deal_id)
Index("ix_activities_follow_up_date", activities.c.follow_up_date)
Index("ix_stage_changes_deal_id", stage_changes.c.deal_id)
