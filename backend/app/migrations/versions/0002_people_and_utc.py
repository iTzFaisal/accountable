"""People, who added and changed each record, UTC times and row-level security.

Additive only, so the previous version keeps working while Render swaps them:
one new table and nullable columns, nothing renamed or dropped.

Revision ID: 0002_people_and_utc
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from app.clock import local_text_to_utc_text

revision = "0002_people_and_utc"
down_revision = "0001_baseline"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")

# The times each table stored without an offset before sign-in.
TIME_COLUMNS = {
    "organizations": ("created_at", "updated_at"),
    "contacts": ("created_at", "updated_at"),
    "deals": ("created_at", "updated_at"),
    "activities": ("occurred_at", "created_at", "updated_at"),
    "stage_changes": ("changed_at",),
}

# Every table, Alembic's own included, so the publishable key reaches nothing
# through Supabase's Data API.
SECURED_TABLES = (*RECORD_TABLES, "stage_changes", "people", "alembic_version")


def _add_person_columns() -> None:
    for table in RECORD_TABLES:
        for column in ("added_by_id", "changed_by_id"):
            op.add_column(
                table,
                sa.Column(column, sa.Text, sa.ForeignKey("people.id")),
                inline_references=True,
            )


def _convert_times_to_utc(connection: sa.Connection) -> None:
    for table_name, columns in TIME_COLUMNS.items():
        table = sa.table(table_name, sa.column("id"), *[sa.column(name) for name in columns])
        for row in connection.execute(sa.select(table)).all():
            values = {name: local_text_to_utc_text(row._mapping[name]) for name in columns}
            connection.execute(sa.update(table).where(table.c.id == row.id).values(**values))


def _enable_row_level_security() -> None:
    for table in SECURED_TABLES:
        op.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.Text, primary_key=True),
        sa.Column("email", sa.Text),
    )
    _add_person_columns()
    dialect = op.get_context().dialect.name
    if dialect == "sqlite":
        _convert_times_to_utc(op.get_bind())
    elif dialect == "postgresql":
        _enable_row_level_security()


def downgrade() -> None:
    for table in RECORD_TABLES:
        for column in ("changed_by_id", "added_by_id"):
            op.drop_column(table, column)
    op.drop_table("people")
