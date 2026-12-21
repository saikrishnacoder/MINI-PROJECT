"""Database session tests."""

from uuid import UUID, uuid4

import pytest
from conftest import _testing_database_url
from fastapi.testclient import TestClient
from sqlalchemy import Engine, event, select, text
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.main import create_app
from app.models.users import Project, ProjectMember


@pytest.mark.parametrize("name", ["tenor", "live_test", "postgres", "x" * 59 + "_test"])
def test_refuses_unsafe_schema_reset(monkeypatch, name):
    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost/live_test")
    monkeypatch.setenv("TEST_DATABASE_URL", f"postgresql://localhost/{name}")
    with pytest.raises(pytest.UsageError, match="separate disposable database"):
        _testing_database_url()


def test_session_runs_select_one(db_session: Session) -> None:
    assert db_session.execute(text("SELECT 1")).scalar_one() == 1


def test_session_writes_are_rolled_back(db_session: Session, engine: Engine) -> None:
    db_session.execute(text("CREATE TABLE rollback_probe (id integer)"))
    db_session.execute(text("INSERT INTO rollback_probe VALUES (1)"))
    db_session.commit()

    with engine.connect() as other_connection:
        visible = other_connection.execute(
            text("SELECT to_regclass('rollback_probe')")
        ).scalar_one()

    assert visible is None


@pytest.mark.parametrize("failure_point", ["membership insert", "commit", None])
def test_create_project_reports_success_only_for_committed_project_and_owner(
    engine: Engine, failure_point: str | None
) -> None:
    title = f"Transaction probe {uuid4()}"
    email = f"{uuid4()}@example.com"
    credentials = {"email": email, "password": "transaction-test-password"}
    attempted_project_ids: list[UUID] = []

    def inspect_membership_insert(_mapper, connection, membership: ProjectMember) -> None:
        if membership.user_id != user_id:
            return
        project_id = membership.project_id
        assert connection.scalar(select(Project.title).where(Project.id == project_id)) == title
        attempted_project_ids.append(project_id)
        if failure_point == "membership insert":
            membership.role = "invalid-test-role"

    def fail_commit(session: Session) -> None:
        project_id = attempted_project_ids[0]
        assert (
            session.scalar(select(ProjectMember.role).where(ProjectMember.project_id == project_id))
            == "owner"
        )
        session.execute(
            text("""
            CREATE TEMP TABLE commit_probe (
                id integer PRIMARY KEY,
                parent_id integer REFERENCES commit_probe(id) DEFERRABLE INITIALLY DEFERRED
            ) ON COMMIT DROP
        """)
        )
        session.execute(text("INSERT INTO commit_probe (id, parent_id) VALUES (1, 2)"))

    with TestClient(create_app(), raise_server_exceptions=False) as client:
        registered = client.post("/api/v1/auth/register", json=credentials)
        assert registered.status_code == 201
        user_id = UUID(registered.json()["id"])
        login = client.post("/api/v1/auth/login", json=credentials)
        assert login.status_code == 200
        event.listen(ProjectMember, "before_insert", inspect_membership_insert)
        if failure_point == "commit":
            event.listen(SessionLocal, "before_commit", fail_commit)
        try:
            response = client.post(
                "/api/v1/projects",
                json={"title": title},
                headers={"Authorization": f"Bearer {login.json()['access_token']}"},
            )
        finally:
            event.remove(ProjectMember, "before_insert", inspect_membership_insert)
            if failure_point == "commit":
                event.remove(SessionLocal, "before_commit", fail_commit)

    [project_id] = attempted_project_ids
    with Session(engine) as reader:
        project = reader.get(Project, project_id)
        membership = reader.scalar(
            select(ProjectMember).where(ProjectMember.project_id == project_id)
        )
        if failure_point:
            assert response.status_code == 500
            assert project is None
            assert membership is None
        else:
            assert response.status_code == 201
            assert response.json()["id"] == str(project_id)
            assert project is not None
            assert membership is not None and membership.role == "owner"
