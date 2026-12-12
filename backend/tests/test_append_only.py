"""The append-only tables reject UPDATE and DELETE in the database itself."""

import uuid

import pytest
from sqlalchemy import select, text, update
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.models.baselines import Approval, Baseline, BaselineRequirement
from app.models.requirements import Requirement, RequirementVersion
from app.models.users import Project, Stakeholder, User

APPEND_ONLY = [
    (RequirementVersion, {"text": "rewritten after approval"}),
    (Baseline, {"hash": "0" * 64}),
    (BaselineRequirement, {"baseline_id": uuid.uuid4()}),
    (Approval, {"decision": "rejected"}),
]


def seed(session: Session) -> dict[str, object]:
    """Insert one chain of rows that reaches every append-only table."""
    user = User(email=f"{uuid.uuid4()}@example.com", hashed_password="fixture-only")
    session.add(user)
    session.flush()

    project = Project(owner_id=user.id, title="Append-only probe")
    session.add(project)
    session.flush()

    requirement = Requirement(
        project_id=project.id,
        key="REQ-001",
        type="functional",
        priority="high",
    )
    session.add(requirement)
    session.flush()

    version = RequirementVersion(
        requirement_id=requirement.id,
        text="The workspace must keep every approved wording.",
        provenance="human",
        created_by_id=user.id,
    )
    session.add(version)
    session.flush()

    baseline = Baseline(project_id=project.id, version=1, hash="a" * 64)
    session.add(baseline)
    session.flush()

    requirement_version = BaselineRequirement(
        baseline_id=baseline.id,
        requirement_version_id=version.id,
    )
    session.add(requirement_version)
    session.flush()

    stakeholder = Stakeholder(project_id=project.id, name="Approver")
    session.add(stakeholder)
    session.flush()
    approval = Approval(baseline_id=baseline.id, stakeholder_id=stakeholder.id, decision="approved")
    session.add(approval)
    session.flush()

    return {
        "primary_keys": {
            "RequirementVersion": version.id,
            "Baseline": baseline.id,
            "BaselineRequirement": (baseline.id, version.id),
            "Approval": approval.id,
        },
        "values": {
            "RequirementVersion": {"text": version.text},
            "Baseline": {"hash": baseline.hash},
            "BaselineRequirement": {"baseline_id": baseline.id},
            "Approval": {"decision": approval.decision},
        },
    }


@pytest.mark.parametrize(
    ("model", "changes"), APPEND_ONLY, ids=lambda value: getattr(value, "__name__", None)
)
def test_update_on_append_only_table_is_rejected(
    db_session: Session, model: type, changes: dict[str, object]
) -> None:
    seeded = seed(db_session)
    column, value = next(iter(changes.items()))

    with pytest.raises(DBAPIError) as excinfo, db_session.begin_nested():
        db_session.execute(
            text(f"UPDATE {model.__tablename__} SET {column} = :value"), {"value": value}
        )

    assert "append-only" in str(excinfo.value)

    db_session.expire_all()
    row = db_session.get(model, seeded["primary_keys"][model.__name__])
    for column, original in seeded["values"][model.__name__].items():
        assert getattr(row, column) == original


@pytest.mark.parametrize(
    ("model", "changes"), APPEND_ONLY, ids=lambda value: getattr(value, "__name__", None)
)
def test_delete_on_append_only_table_is_rejected(
    db_session: Session, model: type, changes: dict[str, object]
) -> None:
    seeded = seed(db_session)

    with pytest.raises(DBAPIError) as excinfo, db_session.begin_nested():
        db_session.execute(text(f"DELETE FROM {model.__tablename__}"))

    assert "append-only" in str(excinfo.value)

    db_session.expire_all()
    assert db_session.get(model, seeded["primary_keys"][model.__name__]) is not None


def test_insert_into_append_only_table_is_allowed(db_session: Session) -> None:
    seed(db_session)
    requirement_id = db_session.execute(select(Requirement.id)).scalar_one()

    version = RequirementVersion(
        requirement_id=requirement_id,
        text="A later wording is a new row, not an edit.",
        provenance="human",
    )
    db_session.add(version)
    db_session.flush()

    stored = db_session.execute(
        select(RequirementVersion.text).where(RequirementVersion.id == version.id)
    ).scalar_one()
    assert stored == "A later wording is a new row, not an edit."


def test_mutable_table_can_still_be_updated(db_session: Session) -> None:
    seed(db_session)
    project = db_session.execute(select(Project)).scalar_one()

    db_session.execute(update(Project).values(title="Renamed project"))
    db_session.flush()

    assert db_session.get(Project, project.id).title == "Renamed project"
    assert db_session.execute(text("SELECT 1")).scalar_one() == 1
