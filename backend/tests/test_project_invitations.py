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


def project_path(owner):
    project = client.post("/api/v1/projects", headers=owner, json={"title": "Access controls"})
    return f"/api/v1/projects/{project.json()['id']}"


def test_only_owner_can_see_and_cancel_the_exact_pending_invitation():
    _, owner = register()
    _, member = register()
    _, guest = register()
    email = client.get("/api/v1/auth/session", headers=guest).json()["email"]
    teammate = client.get("/api/v1/auth/session", headers=member).json()["email"]
    path = project_path(owner)
    invitations = f"{path}/invitations"
    cancel = f"{invitations}/cancel"
    client.post(
        f"{path}/work-plan/members", headers=owner, json={"email": teammate}
    ).raise_for_status()
    body = {"email": email, "role": "developer"}
    client.post(invitations, headers=owner, json=body).raise_for_status()
    (pending,) = client.get(invitations, headers=owner).json()
    assert set(pending) == {"email", "role", "created_at", "expires_at"}
    assert pending["email"] == email and pending["role"] == "developer"
    original = {"email": email, "created_at": pending["created_at"]}
    for headers, status in [(member, 403), (guest, 404)]:
        assert client.get(invitations, headers=headers).status_code == status
        assert client.post(cancel, headers=headers, json=original).status_code == status
    fresh = client.post(invitations, headers=owner, json=body).json()
    assert client.post(cancel, headers=owner, json=original).status_code == 409
    (replacement,) = client.get(invitations, headers=owner).json()
    updated = {"email": email, "created_at": replacement["created_at"]}
    assert client.post(cancel, headers=owner, json=updated).status_code == 204
    assert client.get(invitations, headers=owner).json() == []
    assert (
        client.post(
            "/api/v1/invitations/accept", headers=guest, json={"code": fresh["code"]}
        ).status_code
        == 404
    )


def test_removal_is_project_scoped_and_expires_previously_issued_links():
    owner_id, owner = register()
    user_id, teammate = register()
    email = client.get("/api/v1/auth/session", headers=teammate).json()["email"]
    path, other = project_path(owner), project_path(owner)
    profile = f"{path}/team/{user_id}"
    assert client.delete(f"{path}/team/{owner_id}", headers=owner).status_code == 409
    assert client.delete(profile, headers=teammate).status_code == 404
    assert client.delete(profile, headers=owner).status_code == 404
    codes = []
    for project in (path, other):
        result = client.post(
            f"{project}/invitations", headers=owner, json={"email": email, "role": "editor"}
        )
        codes.append({"code": result.json()["code"]})
    accept = "/api/v1/invitations/accept"
    assert client.post(accept, headers=teammate, json=codes[0]).status_code == 200
    assert client.get(f"{path}/invitations", headers=owner).json() == []
    assert client.delete(profile, headers=teammate).status_code == 403
    assert client.delete(profile, headers=owner).status_code == 204
    assert client.get(path, headers=teammate).status_code == 404
    assert client.post(accept, headers=teammate, json=codes[0]).status_code == 404
    assert client.post(accept, headers=teammate, json=codes[1]).status_code == 200
    assert client.get(other, headers=teammate).json()["role"] == "editor"


def test_member_write_must_finish_before_removal():
    from sqlalchemy import select

    from app.db import SessionLocal
    from app.models.users import ProjectMember

    _, owner = register()
    user_id, teammate = register()
    email = client.get("/api/v1/auth/session", headers=teammate).json()["email"]
    path = project_path(owner)
    client.post(
        f"{path}/work-plan/members", headers=owner, json={"email": email}
    ).raise_for_status()
    with SessionLocal.begin() as session:
        session.scalar(
            select(ProjectMember)
            .where(ProjectMember.user_id == user_id)
            .with_for_update(read=True, key_share=True)
        )
        assert client.delete(f"{path}/team/{user_id}", headers=owner).status_code == 409
    assert client.delete(f"{path}/team/{user_id}", headers=owner).status_code == 204
