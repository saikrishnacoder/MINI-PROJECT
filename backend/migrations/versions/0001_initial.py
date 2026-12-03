"""Initial empty baseline.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-03

The schema is still empty by design: models arrive in a later slice. This
revision exists so ``alembic upgrade head`` records a version and future
revisions have a parent.
"""

from collections.abc import Sequence

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Apply this revision."""


def downgrade() -> None:
    """Revert this revision."""
