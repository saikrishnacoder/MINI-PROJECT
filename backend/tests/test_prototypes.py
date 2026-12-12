"""Prototype flow, trace validation and persistence against reviewed scope."""

import uuid
from copy import deepcopy

from test_architecture import client, create_scope
from test_baselines import register
from test_changes import create_model


def test_prototype_saves_editable_screens_with_pinned_coverage():
    _, owner = register()
    _, outsider = register()
    project_id, baseline, _ = create_scope(owner, "Prototype scope")
    path = f"/api/v1/projects/{project_id}"
    architecture = create_model(path, owner, baseline)
    url = f"{path}/prototypes/{architecture['id']}"
    assert client.get(url, headers=outsider).status_code == 404

    starter = client.get(url, headers=owner).json()
    assert starter["revision"] == 0
    assert starter["baseline_id"] == baseline["id"]
    first, second = starter["model"]["screens"]
    assert starter["model"]["start_screen_id"] == first["id"]
    assert first["actions"][0]["target_screen_id"] == second["id"]
    assert first["requirement_version_ids"] == [
        baseline["manifest"]["requirements"][0]["version_id"]
    ]

    draft = {"expected_revision": 0, "model": deepcopy(starter["model"])}
    draft["model"]["screens"][0]["title"] = "Choose an appointment"
    draft["model"]["screens"][0]["inputs"] = [
        {"id": str(uuid.uuid4()), "label": "Preferred date", "kind": "date", "required": True}
    ]
    saved = client.put(url, headers=owner, json=draft)
    assert saved.status_code == 200, saved.text
    assert saved.json()["revision"] == 1
    assert client.get(url, headers=owner).json() == saved.json()
    assert client.put(url, headers=owner, json=draft).json() == saved.json()

    draft["model"]["screens"][0]["title"] = "Another title"
    assert client.put(url, headers=owner, json=draft).status_code == 409
    draft["expected_revision"] = 1
    for property in ("requirement_version_ids", "component_ids"):
        invalid = deepcopy(draft)
        invalid["model"]["screens"][0][property] = [str(uuid.uuid4())]
        assert client.put(url, headers=owner, json=invalid).status_code == 422
    invalid = deepcopy(draft)
    invalid["model"]["screens"][0]["actions"][0]["target_screen_id"] = str(uuid.uuid4())
    assert client.put(url, headers=owner, json=invalid).status_code == 422
    assert client.get(url, headers=owner).json() == saved.json()

    later = create_model(path, owner, baseline, previous=architecture)
    assert client.get(f"{path}/prototypes/{later['id']}", headers=owner).json()["revision"] == 0
