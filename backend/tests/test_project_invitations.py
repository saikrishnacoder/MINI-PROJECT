"""Project invitations grant only the named recipient the chosen role."""

from test_baselines import client, register


def test_invitation_is_owner_only_and_bound_to_the_recipient():
    _, owner = register()
    _, intended = register()
    _, outsider = register()
    email = client.get("/api/v1/auth/session", headers=intended).json()["email"]
    project = client.post("/api/v1/projects", headers=owner, json={"title": "Invitation roles"})
    path = f"/api/v1/projects/{project.json()['id']}"
    invitations = f"{path}/invitations"
    accept = "/api/v1/invitations/accept"
    invite = {"email": email, "role": "editor"}

    assert client.post(invitations, headers=outsider, json=invite).status_code == 404
    owner_role = client.post(invitations, headers=owner, json={**invite, "role": "owner"})
    assert owner_role.status_code == 422
    first = client.post(invitations, headers=owner, json=invite)
    assert first.status_code == 201
    second = client.post(invitations, headers=owner, json=invite)
    assert second.status_code == 201
    replaced = client.post(accept, headers=intended, json={"code": first.json()["code"]})
    assert replaced.status_code == 404

    code = {"code": second.json()["code"]}
    assert client.post(accept, headers=outsider, json=code).status_code == 403
    assert client.get(path, headers=intended).status_code == 404
    assert client.post(accept, headers=intended, json=code).status_code == 200
    assert client.post(accept, headers=intended, json=code).status_code == 200
    assert client.get(path, headers=intended).json()["role"] == "editor"
    assert client.post(invitations, headers=intended, json=invite).status_code == 403
    members = client.get(f"{path}/team", headers=owner).json()
    intended_id = next(item["user_id"] for item in members if item["email"] == email)
    profile = f"{path}/team/{intended_id}"
    assert client.patch(profile, headers=intended, json={"role": "developer"}).status_code == 403
    assert client.patch(profile, headers=owner, json={"role": "developer"}).status_code == 204
    assert client.get(path, headers=intended).json()["role"] == "developer"
    assert client.patch(path, headers=intended, json={"description": "Changed"}).status_code == 403
    assert (
        client.post(
            f"{path}/requirements", headers=intended, json={"text": "Test", "type": "functional"}
        ).status_code
        == 403
    )
