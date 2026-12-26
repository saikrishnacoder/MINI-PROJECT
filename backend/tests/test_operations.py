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
    config = dict(
        database_url="postgresql://localhost/db",
        vercel=True,
        environment="development",
        llm_provider="gemini",
        gemini_api_key="synthetic",
    )
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(**config, jwt_secret="short")
    settings = Settings(**config, jwt_secret="a" * 40)
    assert settings.secure_session_cookie
    assert not settings.cors_origins
    with pytest.raises(ValidationError, match="HTTPS"):
        Settings(**config, jwt_secret="a" * 40, invitation_site_url="http://app.example")


def test_non_vercel_defaults_to_secure_deployment_when_environment_is_unset(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
        "llm_provider": "gemini",
        "gemini_api_key": "synthetic",
    }
    settings = Settings(**config)
    assert settings.environment == "production"
    assert settings.deployed
    assert settings.secure_session_cookie
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(**{**config, "jwt_secret": "short"})


def test_production_rejects_fake_provider_and_deployed_default(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
    }
    with pytest.raises(ValidationError, match="live LLM_PROVIDER"):
        Settings(**config)
    with pytest.raises(ValidationError, match="live LLM_PROVIDER"):
        Settings(**{**config, "llm_provider": "fake"})
    with pytest.raises(ValidationError, match="LLM_PROVIDER"):
        Settings(**{**config, "environment": "staging"})
    development = Settings(**{**config, "environment": "development", "llm_provider": "fake"})
    assert not development.deployed
    staging = Settings(**{**config, "environment": "staging", "llm_provider": "fake"})
    assert staging.llm_provider == "fake"


def test_deployment_requires_provider_credentials_and_model():
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
        "environment": "production",
        "llm_provider": "gemini",
    }
    with pytest.raises(ValidationError, match="GEMINI_API_KEY"):
        Settings(**config)
    Settings(**{**config, "gemini_api_key": "synthetic"})
    with pytest.raises(ValidationError, match="LLM_MODEL"):
        Settings(**{**config, "llm_provider": "openai", "llm_api_key": "synthetic"})
    Settings(
        **{
            **config,
            "llm_provider": "openai",
            "llm_api_key": "synthetic",
            "llm_model": "test-model",
        }
    )


@pytest.mark.parametrize(
    "values",
    [
        {"environment": "prod"},
        {"environment": ""},
        {"llm_provider": "unknown"},
    ],
)
def test_runtime_labels_reject_unknown_modes(values):
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
        "environment": "production",
        "llm_provider": "gemini",
        "gemini_api_key": "synthetic",
    }
    with pytest.raises(ValidationError):
        Settings(**{**config, **values})


def test_jwt_algorithm_cannot_be_overridden():
    with pytest.raises(ValidationError, match="jwt_algorithm"):
        Settings(
            _env_file=None,
            database_url="postgresql://localhost/db",
            jwt_secret="a" * 40,
            environment="test",
            llm_provider="fake",
            jwt_algorithm="HS512",
        )


@pytest.mark.parametrize(
    ("origin", "environment", "valid"),
    [
        ("https://app.example", "production", True),
        ("http://localhost:5173", "development", True),
        ("http://app.example", "production", False),
        ("https://app.example/path", "production", False),
        ("https://user@app.example", "production", False),
        ("https://@app.example", "production", False),
        ("https://app.example:99999", "production", False),
    ],
)
def test_cors_origins_are_exact_and_secure(origin, environment, valid):
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
        "environment": environment,
        "llm_provider": "fake" if environment == "development" else "gemini",
        "gemini_api_key": "synthetic",
        "cors_origins": [origin],
    }
    if valid:
        Settings(**config)
    else:
        with pytest.raises(ValidationError, match="CORS_ORIGINS"):
            Settings(**config)


@pytest.mark.parametrize(
    ("url", "valid"),
    [
        ("https://gateway.example/v1", True),
        ("http://gateway.example/v1", False),
        ("https://user:pass@gateway.example/v1", False),
        ("https://gateway.example/v1?key=secret", False),
    ],
)
def test_deployed_custom_provider_url_requires_https_without_embedded_secrets(url, valid):
    config = {
        "_env_file": None,
        "database_url": "postgresql://localhost/db",
        "jwt_secret": "a" * 40,
        "environment": "production",
        "llm_provider": "openai",
        "llm_api_key": "synthetic",
        "llm_model": "test-model",
        "llm_base_url": url,
    }
    if valid:
        Settings(**config)
    else:
        with pytest.raises(ValidationError, match="LLM_BASE_URL"):
            Settings(**config)


def test_release_is_validated_and_tied_to_error_diagnostics(monkeypatch, caplog):
    release = "1234abcd" * 5
    monkeypatch.setenv("VERCEL_GIT_COMMIT_SHA", release)
    monkeypatch.setenv("GITHUB_SHA", "a" * 40)
    monkeypatch.setattr(get_settings(), "environment", "production")
    app = create_app()

    @app.get("/api/v1/failed")
    def fail():
        raise ValueError("private text")

    with TestClient(app) as client:
        assert client.get("/api/v1/health").headers["x-tenor-release"] == release
        response = client.get("/api/v1/failed")
        assert response.status_code == 500
        assert response.headers["x-tenor-release"] == release
        assert f"release={release}" in caplog.text
        assert "private text" not in caplog.text
    monkeypatch.setenv("VERCEL_GIT_COMMIT_SHA", "private text")
    with TestClient(create_app()) as client:
        assert client.get("/api/v1/health").headers["x-tenor-release"] == "local"


def test_report_receipt_matches_log_and_rejects_private_input(monkeypatch, caplog):
    monkeypatch.setenv("VERCEL_GIT_COMMIT_SHA", "a" * 40)
    monkeypatch.setattr(get_settings(), "environment", "production")
    payload = {"area": "projects", "category": "asset", "release": "b" * 40}
    path = "/api/v1/error-reports"
    with TestClient(create_app()) as client:
        assert client.post(path, json=payload).status_code == 403
        client.headers["X-Tenor-Request"] = "1"
        for key in ("area", "category", "message", "stack", "url", "release"):
            assert client.post(path, json={**payload, key: "private text"}).status_code == 422
        assert "Browser report" not in caplog.text
        response = client.post(
            path, json=payload, headers={"X-Request-ID": "private text", "Cookie": "a=private"}
        )
        assert response.status_code == 202
        reference = response.headers["x-request-id"]
        assert response.json() == {"support_id": reference[:12]}
        assert f"Browser report id={reference} area=projects category=asset" in caplog.text
        assert "web_release=" + "b" * 40 in caplog.text
        assert "api_release=" + "a" * 40 in caplog.text
        assert "private" not in caplog.text
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["referrer-policy"] == "no-referrer"
        assert response.headers["permissions-policy"] == (
            "camera=(), microphone=(), geolocation=(), payment=()"
        )


@pytest.mark.parametrize(
    ("environment", "vercel", "expected_hsts"),
    [
        ("development", False, None),
        ("test", False, None),
        ("test", True, "max-age=31536000"),
        ("staging", False, "max-age=31536000"),
        ("production", False, "max-age=31536000"),
    ],
)
def test_api_hsts_follows_deployment_mode(monkeypatch, environment, vercel, expected_hsts):
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", environment)
    monkeypatch.setattr(settings, "vercel", vercel)
    with TestClient(create_app(), base_url="https://testserver") as client:
        response = client.post(
            "/api/v1/error-reports",
            headers={"X-Tenor-Request": "1"},
            json={"area": "projects", "category": "asset", "release": "local"},
        )
        assert response.status_code == 202
        assert response.headers.get("strict-transport-security") == expected_hsts


def test_reports_stay_bounded_without_postgres(monkeypatch):
    def offline(*args):
        raise AssertionError("report must not depend on storage")

    monkeypatch.setattr(get_settings(), "environment", "production")
    monkeypatch.setattr("app.rate_limit._postgres_wait", offline)
    with TestClient(create_app(), headers={"X-Tenor-Request": "1"}) as client:
        payload = {"area": "public", "category": "render", "release": "local"}
        for _ in range(10):
            assert client.post("/api/v1/error-reports", json=payload).status_code == 202
        rejected = client.post("/api/v1/error-reports", json=payload)
        assert rejected.status_code == 429
        assert 0 < int(rejected.headers["retry-after"]) <= 60
        assert client.get("/api/v1/health").status_code == 200


@pytest.mark.parametrize("streamed", [False, True])
@pytest.mark.parametrize(
    ("path", "limit"),
    [("/auth/register", 16384), ("/projects", 2097152), ("/analytics/events", 16384)],
)
def test_api_limits_declared_and_streamed_bodies(streamed, path, limit):
    with TestClient(create_app()) as client:
        body = b"private-" + b"0" * (limit - 8)
        headers = {"content-type": "application/json"}
        assert client.post("/api/v1" + path, content=body, headers=headers).status_code == 422
        response = client.post(
            "/api/v1" + path,
            content=iter([body, b"1"]) if streamed else body + b"1",
            headers=headers,
        )
        assert response.status_code == 413
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["x-request-id"]
        assert "private-" not in response.text


def test_deployment_has_no_public_api_docs_and_limits_cors(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "vercel", True)
    monkeypatch.setattr(settings, "cors_origins", ["https://frontend.example"])
    with TestClient(create_app()) as client:
        for path in ("/docs", "/redoc", "/openapi.json"):
            assert client.get(path).status_code == 404
        headers = {
            "origin": settings.cors_origins[0],
            "access-control-request-method": "DELETE",
            "access-control-request-headers": "X-Tenor-Request,Authorization,Content-Type",
        }
        assert client.options("/api/v1/projects", headers=headers).status_code == 200
        headers["access-control-request-headers"] = "X-Unsupported"
        assert client.options("/api/v1/projects", headers=headers).status_code == 400


def test_project_limits_follow_authorized_accounts_across_workers(monkeypatch):
    from test_baselines import register
    from test_project_invitations import project_path

    _, owner = register()
    _, other = register()
    a, b, c = project_path(owner), project_path(owner), project_path(other)
    settings = get_settings()
    monkeypatch.setattr(settings, "project_ai_per_minute", 1)
    monkeypatch.setattr(settings, "vercel", True)
    payload = {"task": "smoke_test", "context": {}}
    with TestClient(create_app()) as first, TestClient(create_app()) as second:
        assert first.post(f"{a}/ai/run", headers=other, json=payload).status_code == 404
        assert first.post(f"{a}/ai/run", headers=owner, json=payload).status_code == 200
        for url, body in [("intake", {"text": "Test"}), ("audit/ai", {}), ("ai/run", payload)]:
            result = second.post(f"{b}/{url}", headers=owner, json=body)
            assert result.status_code == 429
            assert 0 < int(result.headers["retry-after"]) <= 60
        assert first.post(f"{c}/ai/run", headers=other, json=payload).status_code == 200
        invite = {"email": "person@example.com", "role": "viewer"}
        for instance in (first, second):
            instance.app.state.account_limits["invitation_send"].limit = 1
        assert first.post(f"{a}/invitations", headers=owner, json=invite).status_code == 201
        assert second.post(f"{b}/invitations", headers=owner, json=invite).status_code == 429

        def offline(*args):
            raise OperationalError("private-query", {}, RuntimeError("private-store"))

        monkeypatch.setattr("app.rate_limit._postgres_wait", offline)
        failure = second.post(f"{b}/ai/run", headers=owner, json=payload)
        assert failure.status_code == 503
        assert failure.headers["retry-after"] == "60"
        assert "private-" not in failure.text
