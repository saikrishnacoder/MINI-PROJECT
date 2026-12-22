"""Deployment checks for failures, shared limits, and request diagnostics."""

import re
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError

from app.api.routes import health
from app.config import Settings, get_settings
from app.main import create_app


def test_ready_with_migrated_schema():
    with TestClient(create_app()) as client:
        response = client.get("/api/v1/ready")
        assert response.status_code == 200
        assert response.json() == {"status": "ready", "service": "tenor-api"}
        assert response.headers["cache-control"] == "no-store"


def test_db_failure_does_not_hide_liveness_or_disclose_details(monkeypatch, caplog):
    @contextmanager
    def offline():
        raise OperationalError("private-query", {}, RuntimeError("private-database-name"))
        yield

    monkeypatch.setattr(health.engine, "begin", offline)
    with TestClient(create_app()) as client:
        response = client.get("/api/v1/ready")
        assert response.status_code == 503
        assert response.json() == {"status": "unavailable", "service": "tenor-api"}
        assert response.headers["retry-after"] == "10"
        assert response.headers["x-request-id"] in caplog.text
        assert "private-" not in response.text + caplog.text
        assert client.get("/api/v1/health").status_code == 200


def test_shared_auth_limit_is_independent_of_guest_and_other_clients(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "vercel", True)
    monkeypatch.setattr(settings, "auth_attempts_per_minute", 2)
    headers = {"x-vercel-forwarded-for": "192.0.2.153", "X-Tenor-Request": "1"}
    with TestClient(create_app()) as first, TestClient(create_app()) as second:
        assert first.post("/api/v1/auth/login", headers=headers, json={}).status_code == 422
        assert second.post("/api/v1/auth/register", headers=headers, json={}).status_code == 422
        result = first.post("/api/v1/auth/session", headers=headers, json={})
        assert result.status_code == 429
        assert 0 < int(result.headers["retry-after"]) <= 60
        assert result.headers["cache-control"] == "no-store"
        assert result.headers["x-content-type-options"] == "nosniff"
        assert re.fullmatch("[0-9a-f]{32}", result.headers["x-request-id"])
        other = second.post(
            "/api/v1/auth/login", json={}, headers={"x-vercel-forwarded-for": "192.0.2.154"}
        )
        assert other.status_code == 422
        assert other.headers["x-request-id"] != result.headers["x-request-id"]
        other_bucket = first.post("/api/v1/trial/design", headers=headers, json={})
        assert other_bucket.status_code == 400


def test_auth_store_outage_stops_admission_without_leaking_details(monkeypatch, caplog):
    def offline(*args):
        raise OperationalError("private-query", {}, RuntimeError("private-database-name"))

    monkeypatch.setattr(get_settings(), "environment", "production")
    monkeypatch.setattr("app.rate_limit._postgres_wait", offline)
    with TestClient(create_app()) as client:
        result = client.post("/api/v1/auth/login", json={})
        assert result.status_code == 503
        assert result.headers["retry-after"] == "60"
        assert result.headers["x-request-id"] in caplog.text
        assert "private-" not in result.text + caplog.text
        assert client.get("/api/v1/health").status_code == 200


def test_error_reference_links_safe_diagnostics_and_handles_cors(monkeypatch, caplog):
    monkeypatch.setattr(get_settings(), "environment", "production")
    monkeypatch.setattr(get_settings(), "cors_origins", ["https://frontend.example"])
    app = create_app()

    @app.get("/api/v1/probe/{item}")
    def fail(item: str):
        raise RuntimeError("private-database-name")

    with TestClient(app) as client:
        result = client.get(
            "/api/v1/probe/private-identifier?value=private-query",
            headers={"origin": "https://frontend.example", "x-request-id": "private-supplied"},
        )
        assert result.status_code == 500
        assert result.headers["cache-control"] == "no-store"
        reference = result.headers["x-request-id"]
        assert re.fullmatch("[0-9a-f]{32}", reference)
        assert reference in caplog.text
        assert "RuntimeError" in caplog.text
        assert "/api/v1/probe/{item}" in caplog.text
        assert "private-" not in result.text + caplog.text
        assert "X-Request-ID" in result.headers["access-control-expose-headers"]


def test_vercel_enforces_secure_defaults_even_if_environment_is_unset():
    config = dict(database_url="postgresql://localhost/db", vercel=True, environment="development")
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(**config, jwt_secret="short")
    settings = Settings(**config, jwt_secret="a" * 40)
    assert settings.secure_session_cookie
    assert not settings.cors_origins
    with pytest.raises(ValidationError, match="HTTPS"):
        Settings(**config, jwt_secret="a" * 40, invitation_site_url="http://app.example")
