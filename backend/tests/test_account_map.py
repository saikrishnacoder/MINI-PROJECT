from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

PATH = "/api/v1/account/map"
SAME_ORIGIN = {"X-Tenor-Request": "1"}


def sign_in(client, credentials):
    assert (
        client.post("/api/v1/auth/session", json=credentials, headers=SAME_ORIGIN).status_code
        == 200
    )


def register(client):
    credentials = {"email": f"map-{uuid4()}@example.com", "password": "test-map-password"}
    assert client.post("/api/v1/auth/register", json=credentials).status_code == 201
    sign_in(client, credentials)
    return credentials


def test_account_map_handoff_is_private_and_versioned():
    with TestClient(app) as guest, TestClient(app) as device, TestClient(app) as stranger:
        assert guest.get(PATH).status_code == 401
        credentials = register(guest)
        empty = guest.get(PATH).json()
        assert empty["version"] == 0 and empty["map"] is None
        snapshot = {
            "schema_version": 1,
            "nodes": [
                {
                    "id": node,
                    "name": name,
                    "kind": "service",
                    "responsibility": "Search the catalogue.",
                    "requirement_version_ids": [node],
                }
                for node, name in [("REQ-01", "Search"), ("REQ-02", "Index")]
            ],
            "connections": [{"source_id": "REQ-01", "target_id": "REQ-02", "label": "Query"}],
            "tests": [],
            "layout": {"REQ-01": {"x": 2.75, "z": -1.5}},
        }
        payload = {"account_id": empty["account_id"], "expected_version": 0, "map": snapshot}
        assert stranger.put(PATH, headers=SAME_ORIGIN, json=payload).status_code == 401
        assert guest.put(PATH, json=payload).status_code == 403
        created = guest.put(PATH, headers=SAME_ORIGIN, json=payload)
        assert created.status_code == 200
        assert created.json() == {"account_id": empty["account_id"], "version": 1, "map": snapshot}

        sign_in(device, credentials)
        assert device.get(PATH).json() == created.json()
        register(stranger)
        assert stranger.get(PATH).json()["map"] is None
        assert stranger.put(PATH, headers=SAME_ORIGIN, json=payload).status_code == 403

        payload["expected_version"] = 1
        snapshot["layout"]["REQ-01"]["x"] = 3.25
        updated = device.put(PATH, headers=SAME_ORIGIN, json=payload)
        assert updated.status_code == 200 and updated.json()["version"] == 2
        assert guest.put(PATH, headers=SAME_ORIGIN, json=payload).status_code == 409
        assert guest.get(PATH).json() == updated.json()

        payload["expected_version"] = 2
        snapshot["layout"]["REQ-01"]["x"] = 29
        assert device.put(PATH, headers=SAME_ORIGIN, json=payload).status_code == 422
        assert device.get(PATH).json() == updated.json()
