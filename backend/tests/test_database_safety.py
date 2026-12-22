import pytest
from database_safety import test_target as target
from database_safety import verify_connection
from sqlalchemy import text

BASE = "postgresql://user@localhost/tenor"


@pytest.mark.parametrize(
    "explicit",
    [
        BASE,
        "postgresql://user@localhost/production",
        "postgresql://user@localhost/postgres",
        "postgresql://user@localhost/" + "x" * 59 + "_test",
        "postgresql://user@remote.invalid/tenor_test",
        "postgresql://user@localhost/tenor_test?dbname=tenor",
        "postgresql://user@localhost/tenor_test?options=-csearch_path=public",
        "postgresql://user@localhost/invalid-name_test",
        "sqlite:///tenor_test",
    ],
)
def test_unsafe_database_is_rejected_before_connecting(explicit):
    with pytest.raises(ValueError, match="Unsafe TEST_DATABASE_URL"):
        target(BASE, explicit)


def test_database_alias_cannot_bypass_separation():
    with pytest.raises(ValueError, match="Unsafe TEST_DATABASE_URL"):
        target(BASE + "_test", "postgresql+psycopg://other@127.0.0.1:5432/tenor_test")
    assert target(BASE, None).database == "tenor_test"
    assert target(BASE, "postgresql://user@localhost/build_test").database == "build_test"


def test_cleanup_checks_database_and_schema(engine):
    with engine.connect() as connection:
        schema = connection.scalar(text("SELECT current_schema()"))
        assert schema.startswith("pytest_")
        with pytest.raises(RuntimeError):
            verify_connection(connection, "other_test", schema)
        with pytest.raises(RuntimeError):
            verify_connection(connection, engine.url.database, "public")
