from unittest.mock import Mock
from uuid import UUID

from fastapi.testclient import TestClient

from app.api.routes import analytics
from app.config import get_settings
from app.main import create_app


def test_analytics_logs_only_enabled_allowlisted_events(monkeypatch):
    monkeypatch.setattr(get_settings(), "analytics_enabled", False)
    log_event = Mock()
    monkeypatch.setattr(analytics.logger, "info", log_event)
    path = "/api/v1/analytics/events"
    headers = {"X-Tenor-Request": "1"}
    event = {"event": "trial_audit_run"}

    with TestClient(create_app()) as client:
        assert client.post(path, json=event, headers=headers).status_code == 204
        log_event.assert_not_called()
        monkeypatch.setattr(get_settings(), "analytics_enabled", True)
        assert client.post(path, json=event).status_code == 403
        assert client.post(path, json={"event": "custom_value"}, headers=headers).status_code == 422
        assert (
            client.post(path, json={**event, "draft": "sensitive"}, headers=headers).status_code
            == 422
        )
        assert client.post(path, json=event, headers={**headers, "Sec-GPC": "1"}).status_code == 204
        log_event.assert_not_called()
        assert client.post(path, json=event, headers=headers).status_code == 204
        log_event.assert_called_once_with("tenor_engagement event=%s", "trial_audit_run")
        onboarding_event = {"event": "onboarding_tour_started"}
        assert client.post(path, json=onboarding_event, headers=headers).status_code == 204
        assert log_event.call_count == 2
        log_event.assert_called_with("tenor_engagement event=%s", "onboarding_tour_started")


def test_pilot_events_accept_only_a_named_milestone_and_random_run_code(monkeypatch):
    monkeypatch.setattr(get_settings(), "analytics_enabled", True)
    log_event = Mock()
    monkeypatch.setattr(analytics.logger, "info", log_event)
    path = "/api/v1/analytics/events"
    headers = {"X-Tenor-Request": "1"}
    run = "de20d777-debd-46d7-9077-c3aef334985a"
    event = {"event": "pilot_first_impact_reviewed", "pilot_run": run}

    with TestClient(create_app()) as client:
        for payload in (
            {"event": event["event"]},
            {**event, "pilot_run": "participant@example.test"},
            {**event, "brief": "sensitive"},
            {**event, "project_id": run},
            {**event, "event": "project_created"},
        ):
            response = client.post(path, json=payload, headers=headers)
            assert response.status_code == 422
            assert "sensitive" not in response.text
            assert "participant@example.test" not in response.text
        assert client.post(path, json=event, headers={**headers, "Sec-GPC": "1"}).status_code == 204
        log_event.assert_not_called()
        assert client.post(path, json=event, headers=headers).status_code == 204
        log_event.assert_called_once_with("tenor_pilot event=%s run=%s", event["event"], UUID(run))


def test_idea_events_only_log_public_slugs(monkeypatch):
    monkeypatch.setattr(get_settings(), "analytics_enabled", True)
    log_event = Mock()
    monkeypatch.setattr(analytics.logger, "info", log_event)
    headers = {"X-Tenor-Request": "1"}
    path = "/api/v1/analytics/events"
    event = {"event": "idea_editable_brief_opened", "idea": "food-rescue"}
    with TestClient(create_app()) as client:
        assert (
            client.post(path, json={**event, "idea": "private-brief"}, headers=headers).status_code
            == 422
        )
        assert (
            client.post(path, json={**event, "brief": "secret"}, headers=headers).status_code == 422
        )
        assert client.post(path, json=event, headers={**headers, "Sec-GPC": "1"}).status_code == 204
        log_event.assert_not_called()
        assert client.post(path, json=event, headers=headers).status_code == 204
        log_event.assert_called_once_with(
            "tenor_idea event=%s idea=%s", event["event"], event["idea"]
        )
