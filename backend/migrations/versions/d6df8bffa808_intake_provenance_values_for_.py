"""intake provenance values for requirement versions

Revision ID: d6df8bffa808
Revises: 9fe20fbc8bec
Create Date: 2026-12-03
"""

from collections.abc import Sequence

from alembic import op

revision: str = "d6df8bffa808"
down_revision: str | None = "9fe20fbc8bec"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD = "provenance IN ('human', 'ai', 'imported')"
NEW = (
    "provenance IN ('human', 'ai', 'imported', 'explicit', 'derived', "
    "'assumption', 'recommendation', 'open_question')"
)


def upgrade() -> None:
    op.drop_constraint("provenance", "requirement_versions", type_="check")
    op.create_check_constraint("provenance", "requirement_versions", NEW)


def downgrade() -> None:
    op.execute("ALTER TABLE requirement_versions DISABLE TRIGGER USER")
    op.execute(
        "UPDATE requirement_versions SET provenance = 'ai' "
        "WHERE provenance IN ('explicit', 'derived', 'assumption', "
        "'recommendation', 'open_question')"
    )
    op.execute("ALTER TABLE requirement_versions ENABLE TRIGGER USER")
    op.drop_constraint("provenance", "requirement_versions", type_="check")
    op.create_check_constraint("provenance", "requirement_versions", OLD)
