"""Database session tests."""

from sqlalchemy import Engine, text
from sqlalchemy.orm import Session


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
