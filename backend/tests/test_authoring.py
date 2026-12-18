"""Tests that register agents through the API, as the UI does."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from ravnar import Ravnar

FACTORY = "ravnar_nebari_chat.make_authored_agent"

# A model on an OpenAI-compatible server needs no API key in the environment.
LOCAL = {"model": "llama3", "baseUrl": "http://localhost:11434/v1"}


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    config = tmp_path / "ravnar.yml"
    config.write_text("agents:\n  dynamic:\n    enabled: true\n")
    # Run in an empty folder, so a developer's own config.yml is not read.
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.setenv("RAVNAR_CONFIG", str(config))
    monkeypatch.setenv("RAVNAR_LOCAL_STORAGE", str(tmp_path / "storage"))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(Ravnar().app) as test_client:
        yield test_client


def register(client: TestClient, **params: Any) -> Any:
    agent = {"cls_or_fn": FACTORY, "params": {"name": "Helper", **params}}
    return client.post("/api/agents", json={"id": "custom-helper", "agent": agent})


def list_ids(client: TestClient) -> list[str]:
    return [agent["id"] for agent in client.get("/api/agents").raise_for_status().json()]


def test_register_a_full_spec(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    # Web search needs a provider that has it. The key is only read, not used.
    monkeypatch.setenv("OPENROUTER_API_KEY", "key")
    response = register(
        client,
        model="openrouter:anthropic/claude-sonnet-4.6",
        description="Answers questions",
        category="general",
        author="ada",
        instructions="Be brief.",
        settings={"temperature": 0.2, "maxTokens": 500, "stopSequences": ["END"], "thinking": "low"},
        effortLevels=["low", "high"],
        webSearch={"allowedDomains": ["example.com"], "maxUses": 2},
        quickPrompts=[{"title": "Plan", "prompt": "Help me plan."}],
        retries=2,
        toolTimeout=30,
    )
    agent = response.raise_for_status().json()
    identity = agent["capabilities"]["identity"]
    assert identity["name"] == "Helper"
    assert identity["description"] == "Answers questions"
    assert identity["metadata"] == {"authored": True, "category": "general", "author": "ada"}
    assert agent["capabilities"]["custom"] == {"effortLevels": ["low", "high"]}
    assert agent["quickPrompts"] == [{"title": "Plan", "prompt": "Help me plan."}]
    assert "custom-helper" in list_ids(client)


@pytest.mark.parametrize(
    ("params", "message"),
    [
        (
            {"model": "openrouter:anthropic/claude-sonnet-4.6", "webSearch": True, "imageGeneration": True},
            "Image generation cannot be used with this model. It can use web search.",
        ),
        (
            {**LOCAL, "webSearch": True, "imageGeneration": True},
            "Web search and Image generation cannot be used with this model.",
        ),
        # No provider in the image has web fetch, so the form does not offer it.
        ({**LOCAL, "webFetch": True}, "webFetch"),
        ({**LOCAL, "webSearch": True}, "Web search cannot be used with this model. It has no built-in tools."),
    ],
)
def test_a_built_in_tool_needs_a_model_that_has_it(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, params: dict[str, Any], message: str
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "key")
    response = register(client, **params)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert "custom-helper" not in list_ids(client)


def test_secrets_are_read_from_the_server(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NEBARI_CHAT_SECRET_VLLM", "key")
    register(client, **LOCAL, apiKeySecret="vllm").raise_for_status()


@pytest.mark.parametrize(
    ("params", "message"),
    [
        ({"apiKeySecret": "VLLM"}, "Ask an administrator to set NEBARI_CHAT_SECRET_VLLM"),
        ({"mcpServers": [{"url": "http://127.0.0.1:9/mcp", "tokenSecret": "crm"}]}, "NEBARI_CHAT_SECRET_CRM"),
        # A name cannot reach a variable outside the prefix.
        ({"apiKeySecret": "../PATH"}, "apiKeySecret"),
        # The key itself is not accepted.
        ({"apiKey": "sk-123"}, "apiKey"),
        ({"mcpServers": [{"url": "http://127.0.0.1:9/mcp", "token": "t"}]}, "token"),
    ],
)
def test_a_secret_must_be_set_by_an_operator(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, params: dict[str, Any], message: str
) -> None:
    # A variable without the prefix must not be found by its bare name.
    monkeypatch.setenv("VLLM", "key")
    response = register(client, **LOCAL, **params)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert "custom-helper" not in list_ids(client)


def test_an_exported_agent_loads_from_the_config_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # ravnar renders the strings of a config file as templates three times, and
    # the UI escapes text for that when it exports an agent. If an upgrade of
    # ravnar changes the count, change CONFIG_FILE_PASSES in the frontend's
    # export.ts and both literals here and in export.test.ts.
    escaped = "Say {{ '{{' }} '{{ '{{' }}' }} '{{ '{{' }} '{{ '{{' }}' }}' }} hi }}"
    config = tmp_path / "ravnar.yml"
    config.write_text(
        f"""\
agents:
  static:
    helper:
      cls_or_fn: {FACTORY}
      params:
        name: Helper
        model: llama3
        baseUrl: http://localhost:11434/v1
        authored: false
        instructions: "{escaped}"
"""
    )
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.setenv("RAVNAR_CONFIG", str(config))
    monkeypatch.setenv("RAVNAR_LOCAL_STORAGE", str(tmp_path / "storage"))

    from _ravnar.config import Config

    agent: Any = Config.parse().agents.static["helper"]()
    assert agent._spec.instructions == "Say {{ hi }}"

    with TestClient(Ravnar().app) as test_client:
        (listed,) = test_client.get("/api/agents").raise_for_status().json()
    assert "metadata" not in listed["capabilities"]["identity"]


def test_snake_case_is_accepted(client: TestClient) -> None:
    response = register(client, model="llama3", base_url="http://localhost:11434/v1", effort_levels=[])
    assert "custom" not in response.raise_for_status().json()["capabilities"]


@pytest.mark.parametrize(
    ("params", "message"),
    [
        ({**LOCAL, "name": ""}, "name"),
        ({"model": "claude"}, "Start with the provider"),
        ({"model": "nope:claude"}, "model"),
        ({"model": "openai:gpt-5.5"}, "no API key for this provider (OPENAI_API_KEY is not set)"),
        ({**LOCAL, "settings": {"temperature": 9}}, "settings.temperature"),
        ({**LOCAL, "surprise": 1}, "surprise"),
        ({**LOCAL, "mcpServers": [{"url": "not a url"}]}, "mcpServers.0.url"),
    ],
)
def test_a_bad_spec_is_rejected_with_a_reason(client: TestClient, params: dict[str, Any], message: str) -> None:
    response = register(client, **params)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert "custom-helper" not in list_ids(client)


def test_an_agent_that_fails_to_start_does_not_break_the_list(client: TestClient) -> None:
    # Nothing listens on port 9, so the tools of this server cannot be read.
    response = register(client, **LOCAL, mcpServers=[{"url": "http://127.0.0.1:9/mcp"}])
    assert response.status_code == 422
    assert "could not start" in response.json()["detail"]

    # ravnar keeps the agent. The list must still load so the UI can remove it.
    assert "custom-helper" in list_ids(client)
    client.delete("/api/agents/custom-helper").raise_for_status()
    assert "custom-helper" not in list_ids(client)
