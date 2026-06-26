"""notifications presence dm receipts

Revision ID: 9b8c7d6e5f4a
Revises: fce3cd8df64c
Create Date: 2026-06-25 18:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9b8c7d6e5f4a"
down_revision: Union[str, None] = "fce3cd8df64c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _columns(table_name: str) -> set[str]:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    return {
        column["name"]
        for column in inspector.get_columns(table_name)
    }


def upgrade() -> None:
    notification_columns = _columns("notifications")
    if "metadata" not in notification_columns:
        op.add_column(
            "notifications",
            sa.Column("metadata", sa.JSON(), nullable=True),
        )

    user_columns = _columns("users")
    if "last_seen" not in user_columns:
        op.add_column(
            "users",
            sa.Column("last_seen", sa.DateTime(), nullable=True),
        )

    dm_message_columns = _columns("dm_messages")
    if "delivered_at" not in dm_message_columns:
        op.add_column(
            "dm_messages",
            sa.Column("delivered_at", sa.DateTime(), nullable=True),
        )
    if "read_at" not in dm_message_columns:
        op.add_column(
            "dm_messages",
            sa.Column("read_at", sa.DateTime(), nullable=True),
        )


def downgrade() -> None:
    dm_message_columns = _columns("dm_messages")
    if "read_at" in dm_message_columns:
        op.drop_column("dm_messages", "read_at")
    if "delivered_at" in dm_message_columns:
        op.drop_column("dm_messages", "delivered_at")

    user_columns = _columns("users")
    if "last_seen" in user_columns:
        op.drop_column("users", "last_seen")

    notification_columns = _columns("notifications")
    if "metadata" in notification_columns:
        op.drop_column("notifications", "metadata")
