"""Guest generation sends redacted input and accepts only grounded designs."""

import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.api.routes import trial
from app.config import get_settings
from app.main import create_app
from app.schemas.projects import BRIEF_RULES, TrialDesignRequest

PATH = "/api/v1/trial/design"
HEADERS = {"X-Tenor-Request": "1"}
VALID = {"title": "Book rooms", "brief": "Members need to reserve a recording room online."}
REVIEW_CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "eval" / "trial-review-cases.json").read_text()
)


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
        return json.dumps(
            {
                "version": 1,
                "goal": "Let gardeners reserve packets.",
                "users": ["Gardeners"],
                "success_check": "A gardener can reserve an available packet.",
                "workflow": [step],
            }
        )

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


def test_a_rule_based_on_an_open_decision_is_only_a_proposal(monkeypatch):
    settings = get_settings().model_copy(
        update={"llm_provider": "gemini", "gemini_api_key": "synthetic-key"}
    )
    monkeypatch.setattr(trial, "get_settings", lambda: settings)
    source = "The team has not decided how to notify people."
    invented_rule = "An offer must include a unique confirmation link."
    output = {
        "version": 1,
        "goal": "Contact someone about an opening.",
        "users": ["Staff"],
        "success_check": "Staff can contact a person.",
        "workflow": [
            {
                "actor": "Staff",
                "action": "contact the next person",
                "source": source,
                "kind": "notification",
                "component": "Offers",
                "record": "Offer",
                "rule": invented_rule,
                "acceptance_check": "An offer is sent.",
            }
        ],
    }
    monkeypatch.setattr(trial, "complete", lambda *_: json.dumps(output))
    with TestClient(create_app(), headers=HEADERS) as client:
        response = client.post(PATH, json={"title": "Waitlist", "brief": source})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["workflow"][0]["rule"] == source
    assert result["review"]["open_questions"][0]["source"] == source
    assert result["review"]["assumptions"] == [
        {"statement": invented_rule, "source": source, "decision": None}
    ]


@pytest.mark.parametrize("case", REVIEW_CASES, ids=[case["title"] for case in REVIEW_CASES])
@pytest.mark.parametrize("repair", [False, True])
def test_trial_surfaces_constraints_and_questions_missing_from_the_provider(
    monkeypatch, case, repair
):
    settings = get_settings().model_copy(
        update={"llm_provider": "gemini", "gemini_api_key": "synthetic-key"}
    )
    monkeypatch.setattr(trial, "get_settings", lambda: settings)
    rule = case["constraints"][0]["source"]
    output = {
        "version": 1,
        "goal": "Support controlled access.",
        "users": ["Staff"],
        "success_check": "Staff can manage one request.",
        "workflow": [
            {
                "actor": "Staff",
                "action": "review the request",
                "source": case["brief"].split(". ")[0],
                "kind": "task",
                "component": "Requests",
                "record": "Request",
                "rule": "Review an incoming request.",
                "acceptance_check": "Staff can open the request.",
            }
        ],
        "review": {
            "constraints": [
                {
                    "source": rule,
                    "acceptance_check": "Reject confirmation at 16 minutes."
                    if "15 minutes" in rule
                    else rule,
                },
                {"source": case["questions"][0], "acceptance_check": "A default is selected."},
            ],
            "assumptions": [
                {"statement": "Suggest manual review.", "source": rule, "decision": "confirmed"},
                {"statement": "Require a deposit.", "source": "Users must pay a deposit."},
            ],
        },
    }
    calls = []

    def generate(system, prompt, *_args):
        calls.append(system)
        if system == trial._SYSTEM or not repair:
            return json.dumps(output)
        exact_checks = {
            "An offer expires after 15 minutes.": "At 15 minutes, an unconfirmed offer expires.",
            "A slot may be confirmed only once.": "Reject a second confirmation of the same slot.",
            "A resident may borrow at most two tools at a time.": "Reject a third active loan.",
            "The system must never charge fees.": "Trying to pay creates no charge.",
        }
        sources = json.loads(prompt)
        assert rule in sources
        assert case["questions"][0] not in sources
        return json.dumps(
            {
                "constraints": [
                    {"source": source, "acceptance_check": exact_checks[source]}
                    for source in sources
                ]
            }
        )

    monkeypatch.setattr(trial, "complete", generate)
    with TestClient(create_app(), headers=HEADERS) as client:
        response = client.post(PATH, json={key: case[key] for key in ("title", "brief")})
    assert response.status_code == 200, response.text
    review = response.json()["review"]
    constraints = {item["source"]: item["acceptance_check"] for item in review["constraints"]}
    assert {item["source"] for item in case["constraints"]} <= constraints.keys()
    prerequisite = "Staff must check eligibility before approving the loan."
    assert all(
        bool(constraints[item["source"]]) == repair
        for item in case["constraints"]
        if item["source"] != prerequisite
    )
    if prerequisite in constraints:
        assert constraints[prerequisite] == (
            "Attempt the action ‘approving the loan’ before completing ‘check eligibility’. "
            "Verify that the action is blocked."
        )
    assert calls == [trial._SYSTEM, trial._CHECK_SYSTEM]
    assert case["questions"] == [item["source"] for item in review["open_questions"]]
    assert not set(case["questions"]).intersection(constraints)
    assert review["unverified_suggestions"] == 1
    assert [item["decision"] for item in review["assumptions"]] == [None]


@pytest.mark.parametrize(
    ("field", "value", "reason"),
    [
        ("title", "  ab  ", "short"),
        ("title", "x" * 81, "long"),
        ("brief", " " * 50, "short"),
        ("brief", "  " + "x" * 39, "short"),
        ("brief", "x" * 5001, "long"),
    ],
)
def test_rejects_bad_input_before_generation(monkeypatch, field, value, reason):
    monkeypatch.setattr(trial, "complete", lambda *_: pytest.fail("Unexpected provider call"))
    monkeypatch.setattr(get_settings(), "llm_provider", "gemini")
    monkeypatch.setattr(get_settings(), "gemini_api_key", "synthetic")
    with TestClient(create_app(), headers=HEADERS) as client:
        response = client.post(PATH, json={**VALID, field: value})
    assert response.status_code == 400
    assert response.json() == {"detail": BRIEF_RULES[field][reason]}


@pytest.mark.parametrize(("title", "brief"), [("a🌱b", "🌱" * 40), ("a" * 80, "b" * 5000)])
def test_trial_limits_count_trimmed_characters(title, brief):
    data = TrialDesignRequest(title=f" {title} ", brief=f" {brief}\n")
    assert (data.title, data.brief) == (title, brief)


def test_invalid_json_and_missing_fields_are_safe():
    with TestClient(create_app(), headers=HEADERS) as client:
        for content in ('{"title": "private"', "null", "{}", '{"brief": "private"}'):
            response = client.post(
                PATH, content=content, headers={"Content-Type": "application/json"}
            )
            assert response.status_code == 400
            assert "private" not in response.text


def test_trial_limits_roll_across_minute_boundaries(monkeypatch):
    now = 59.5
    monkeypatch.setattr("app.rate_limit.monotonic", lambda: now)
    with TestClient(create_app(), headers=HEADERS) as client:
        for _ in range(5):
            assert client.post(PATH, json={}).status_code == 400
        now = 60.5
        response = client.post(PATH, json=VALID, headers={"X-Forwarded-For": "192.0.2.1"})
        assert response.status_code == 429
        assert response.headers["retry-after"] == "59"
        assert response.headers["cache-control"] == "no-store"
        now = 119.5
        assert client.post(PATH, json={}).status_code == 400


def test_upstash_limit_shared_across_workers_without_sending_input(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "vercel", True)
    monkeypatch.setattr(settings, "upstash_redis_rest_url", "https://redis.example")
    monkeypatch.setattr(settings, "upstash_redis_rest_token", "test-token")
    peers = []

    async def post(self, url, *, json, headers):
        assert url == "https://redis.example"
        assert headers == {"Authorization": "Bearer test-token"}
        assert json[0] == "EVAL"
        assert json[4:6] == [60, 5]
        assert not any(value in str(json) for value in (*VALID.values(), "192.0.2."))
        peers.append(json[3])
        wait = 27 if peers.count(json[3]) > 5 else 0
        return httpx.Response(200, json={"result": wait}, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    peer = {"x-vercel-forwarded-for": "192.0.2.8"}
    with (
        TestClient(create_app(), headers=HEADERS) as first,
        TestClient(create_app(), headers=HEADERS) as second,
    ):
        for client in [first, second, first, second, first]:
            assert client.post(PATH, json=VALID, headers=peer).status_code == 503  # fake provider
        response = second.post(PATH, json=VALID, headers=peer)
        assert response.status_code == 429
        assert response.headers["retry-after"] == "27"
        other = second.post(PATH, json={}, headers={"x-vercel-forwarded-for": "192.0.2.9"})
        assert other.status_code == 400
        assert peers[0] != peers[-1]


def test_shared_limit_fails_closed_only_for_trial(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "llm_provider", "gemini")
    monkeypatch.setattr(settings, "gemini_api_key", "synthetic")
    monkeypatch.setattr(trial, "complete", lambda *_: pytest.fail("Unexpected provider call"))

    async def unavailable(*args, **kwargs):
        raise httpx.ConnectTimeout("offline")

    def database_unavailable(*args):
        raise SQLAlchemyError("offline")

    monkeypatch.setattr("app.rate_limit._postgres_wait", database_unavailable)
    monkeypatch.setattr(httpx.AsyncClient, "post", unavailable)
    with TestClient(create_app(), headers=HEADERS) as client:
        assert client.post(PATH, json=VALID).status_code == 503
        monkeypatch.setattr(settings, "upstash_redis_rest_url", "https://redis.example")
        monkeypatch.setattr(settings, "upstash_redis_rest_token", "test-token")
        assert client.post(PATH, json=VALID).status_code == 503
        assert client.get("/api/v1/health").status_code == 200


def test_postgres_quota_is_shared_between_workers(monkeypatch):
    monkeypatch.setattr(get_settings(), "vercel", True)
    peer = {"x-vercel-forwarded-for": "192.0.2.24"}
    with (
        TestClient(create_app(), headers=HEADERS) as first,
        TestClient(create_app(), headers=HEADERS) as second,
    ):
        for client in (first, second, first, second, first):
            assert client.post(PATH, json={}, headers=peer).status_code == 400
        rejected = second.post(PATH, json={}, headers=peer)
        assert rejected.status_code == 429
        assert 0 < int(rejected.headers["retry-after"]) <= 60


def test_provider_failure_does_not_expose_inputs(monkeypatch, caplog):
    monkeypatch.setattr(get_settings(), "llm_provider", "gemini")
    monkeypatch.setattr(get_settings(), "gemini_api_key", "synthetic")

    def fail(*_):
        raise trial.AIProviderError(VALID["brief"])

    monkeypatch.setattr(trial, "complete", fail)
    with TestClient(create_app(), headers=HEADERS) as client:
        response = client.post(PATH, json=VALID)
    assert response.status_code == 502
    assert "Your text is still here" in response.json()["detail"]
    assert VALID["brief"] not in response.text + caplog.text


@pytest.mark.parametrize(
    "upstream_status,upstream_retry,status,retry_after",
    [(None, None, 504, None), (503, "23", 502, "23"), (429, "invalid", 429, "60")],
)
def test_trial_maps_provider_failures_and_forwards_retry_after(
    monkeypatch, upstream_status, upstream_retry, status, retry_after
):
    settings = get_settings()
    monkeypatch.setattr(settings, "llm_provider", "gemini")
    monkeypatch.setattr(settings, "gemini_api_key", "synthetic")

    def fail(url, **_):
        request = httpx.Request("POST", url)
        if upstream_status is None:
            raise httpx.ReadTimeout("synthetic provider timeout", request=request)
        return httpx.Response(
            upstream_status, request=request, headers={"Retry-After": upstream_retry}
        )

    monkeypatch.setattr(httpx, "post", fail)
    with TestClient(create_app(), headers=HEADERS) as client:
        response = client.post(PATH, json=VALID)
    assert response.status_code == status
    assert response.headers.get("retry-after") == retry_after
    assert "synthetic provider timeout" not in response.text
