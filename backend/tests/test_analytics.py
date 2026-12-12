from unittest.mock import Mock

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
