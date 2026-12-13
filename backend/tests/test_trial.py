"""Guest generation sends redacted input and accepts only grounded designs."""

import json

from fastapi.testclient import TestClient

from app.api.routes import trial
from app.config import get_settings
from app.main import create_app


def test_guest_trial_validates_sources_and_redacts_input(monkeypatch):
    settings = get_settings().model_copy(
        update={"llm_provider": "gemini", "gemini_api_key": "synthetic-key"}
    )
    monkeypatch.setattr(trial, "get_settings", lambda: settings)
    source = "Gardeners must reserve available seed packets."
    step = {
        "actor": "Gardeners",
        "action": "reserve a seed packet",
        "source": source,
        "kind": "booking",
        "component": "Seed reservations",
        "record": "Packet reservation",
        "rule": "Reserve only available packets.",
        "acceptance_check": "An available packet becomes reserved.",
    }

    def generate(system, user):
        assert "owner@example.com" not in user
        assert "contact@example.com" not in user
        assert "[EMAIL]" in user
        return json.dumps({
            "version": 1,
            "goal": "Let gardeners reserve packets.",
            "users": ["Gardeners"],
            "success_check": "A gardener can reserve an available packet.",
            "workflow": [step],
        })

    monkeypatch.setattr(trial, "complete", generate)
    with TestClient(create_app()) as client:
        payload = {
            "title": "Seed library by owner@example.com",
            "brief": f"{source} Contact contact@example.com.",
        }
        assert client.post("/api/v1/trial/design", json=payload).status_code == 403
        headers = {"X-Tenor-Request": "1"}
        response = client.post("/api/v1/trial/design", json=payload, headers=headers)
        assert response.status_code == 200
        assert response.json()["workflow"] == [step]

        step["source"] = "Gardeners also pay for seed bundles."
        response = client.post("/api/v1/trial/design", json=payload, headers=headers)
        assert response.status_code == 502
        assert step["source"] not in response.text
