"""The schema as it was before sign-in.

A local database made before migrations existed is stamped at this revision
and then upgraded, so this file must keep describing exactly that schema.

Revision ID: 0001_baseline
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0001_baseline"
down_revision = None
branch_labels = None
depends_on = None

STAGE_LIST = "'new','qualified','proposal','negotiation','won','lost'"
NAME_CHECK = "length(trim(name)) BETWEEN 1 AND 120"


def _stamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.Text, nullable=False),
        sa.Column("updated_at", sa.Text, nullable=False),
    ]


def _create_organizations() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("website", sa.Text),
        sa.Column("industry", sa.Text),
        sa.Column("notes", sa.Text),
        *_stamps(),
        sa.CheckConstraint(NAME_CHECK, name="ck_organizations_name"),
    )


def _create_contacts() -> None:
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("email", sa.Text),
        sa.Column("phone", sa.Text),
        sa.Column("job_title", sa.Text),
        sa.Column(
            "organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="CASCADE")
        ),
        sa.Column("status", sa.Text, nullable=False, server_default="lead"),
        *_stamps(),
        sa.CheckConstraint(NAME_CHECK, name="ck_contacts_name"),
        sa.CheckConstraint("status IN ('lead','qualified','customer')", name="ck_contacts_status"),
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])


def _create_deals() -> None:
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("main_contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.Text, nullable=False),
        sa.Column("value_cents", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Text, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        *_stamps(),
        sa.CheckConstraint(NAME_CHECK, name="ck_deals_name"),
        sa.CheckConstraint(f"stage IN ({STAGE_LIST})", name="ck_deals_stage"),
        sa.CheckConstraint("value_cents >= 0", name="ck_deals_value"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
        sa.CheckConstraint("position >= 1", name="ck_deals_position"),
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_main_contact_id", "deals", ["main_contact_id"])
    op.create_index("ix_deals_stage", "deals", ["stage"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])


def _create_activities() -> None:
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.Text, nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.Text, nullable=False),
        sa.Column("follow_up_date", sa.Text),
        sa.Column("follow_up_done", sa.Integer, nullable=False, server_default="0"),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        *_stamps(),
        sa.CheckConstraint("type IN ('note','call','email')", name="ck_activities_type"),
        sa.CheckConstraint(
            "length(trim(description)) BETWEEN 1 AND 2000", name="ck_activities_description"
        ),
        sa.CheckConstraint(
            "(contact_id IS NULL) != (deal_id IS NULL)", name="ck_activities_one_parent"
        ),
        sa.CheckConstraint("follow_up_done IN (0, 1)", name="ck_activities_follow_up_done"),
        sa.CheckConstraint(
            "follow_up_date IS NOT NULL OR follow_up_done = 0",
            name="ck_activities_done_needs_date",
        ),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_follow_up_date", "activities", ["follow_up_date"])


def _create_stage_changes() -> None:
    op.create_table(
        "stage_changes",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("from_stage", sa.Text, nullable=False),
        sa.Column("to_stage", sa.Text, nullable=False),
        sa.Column("changed_at", sa.Text, nullable=False),
        sa.CheckConstraint(f"from_stage IN ({STAGE_LIST})", name="ck_changes_from"),
        sa.CheckConstraint(f"to_stage IN ({STAGE_LIST})", name="ck_changes_to"),
        sa.CheckConstraint("from_stage != to_stage", name="ck_changes_different"),
    )
    op.create_index("ix_stage_changes_deal_id", "stage_changes", ["deal_id"])


def upgrade() -> None:
    _create_organizations()
    _create_contacts()
    _create_deals()
    _create_activities()
    _create_stage_changes()


def downgrade() -> None:
    for table in ("stage_changes", "activities", "deals", "contacts", "organizations"):
        op.drop_table(table)
