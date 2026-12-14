"""Separate architecture developers from requirements editors."""

from alembic import op

revision = "0028_developer_role"
down_revision = "0027_baseline_feedback"
branch_labels = None
depends_on = None


def _constraints(developer: bool) -> None:
    extra = ", 'developer'" if developer else ""
    op.drop_constraint(op.f("ck_project_members_role"), "project_members", type_="check")
    op.create_check_constraint(
        op.f("ck_project_members_role"),
        "project_members",
        "role IN ('viewer', 'editor', 'approver', 'owner'" + extra + ")",
    )
    op.drop_constraint(
        op.f("ck_project_invitations_invitation_role"), "project_invitations", type_="check"
    )
    op.create_check_constraint(
        op.f("ck_project_invitations_invitation_role"),
        "project_invitations",
        "role IN ('viewer', 'editor', 'approver'" + extra + ")",
    )


def upgrade() -> None:
    _constraints(True)


def downgrade() -> None:
    op.execute("UPDATE project_members SET role = 'editor' WHERE role = 'developer'")
    op.execute("UPDATE project_invitations SET role = 'editor' WHERE role = 'developer'")
    _constraints(False)
