"""Tests that start the server from a YAML config, as a deployment does."""

import textwrap
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pydantic_ai
import pytest
from fastapi.testclient import TestClient
from pydantic_ai.models.function import AgentInfo, FunctionModel
from pydantic_ai.profiles import ModelProfile
from ravnar import Ravnar

MODEL = """
            model:
              cls_or_fn: pydantic_ai.models.openrouter.OpenRouterModel
              params:
                model_name: anthropic/claude-sonnet-5.5
                provider:
                  cls_or_fn: pydantic_ai.providers.openrouter.OpenRouterProvider
                  params:
                    api_key: unused
"""


def make_echo_agent() -> pydantic_ai.Agent:
    """Make an agent that replies with the model effort it got."""

    async def reply(_messages: Any, info: AgentInfo) -> AsyncIterator[str]:
        yield f"effort={info.model_request_parameters.thinking}"

    return pydantic_ai.Agent(FunctionModel(stream_function=reply, profile=ModelProfile(supports_thinking=True)))


@pytest.fixture
def serve(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Any:
    @contextmanager
    def _serve(agent: str) -> Iterator[TestClient]:
        config = tmp_path / "ravnar.yml"
        config.write_text("agents:\n  static:\n    test:\n" + textwrap.indent(textwrap.dedent(agent), " " * 6))
        # Run in an empty folder, so a developer's own config.yml is not read.
        monkeypatch.chdir(tmp_path)
        monkeypatch.setenv("HOME", str(tmp_path))
        monkeypatch.setenv("RAVNAR_CONFIG", str(config))
        monkeypatch.setenv("RAVNAR_LOCAL_STORAGE", str(tmp_path / "storage"))
        with TestClient(Ravnar().app) as client:
            yield client

    return _serve


def get_capabilities(client: TestClient) -> dict[str, Any]:
    (agent,) = client.get("/api/agents").raise_for_status().json()
    return agent["capabilities"]


def test_capabilities_from_yaml(serve: Any) -> None:
    agent = f"""\
cls_or_fn: ravnar_nebari_chat.ChatAgent
params:
  agent:
    cls_or_fn: pydantic_ai.Agent
    params:
{textwrap.indent(textwrap.dedent(MODEL).strip(), " " * 6)}
  capabilities:
    identity:
      name: Claude
      metadata:
        category: general
    multimodal:
      input:
        image: true
  quick_prompts:
    - title: Plan
      prompt: Help me plan.
"""
    with serve(agent) as client:
        capabilities = get_capabilities(client)
    assert capabilities["identity"]["name"] == "Claude"
    assert capabilities["identity"]["metadata"] == {"category": "general"}
    assert capabilities["multimodal"]["input"]["image"] is True
    assert capabilities["custom"] == {"effortLevels": ["low", "medium", "high", "max"]}


def test_detected_capabilities(serve: Any) -> None:
    agent = f"""\
cls_or_fn: ravnar_nebari_chat.ChatAgent
params:
  effort_levels: []
  agent:
    cls_or_fn: pydantic_ai.Agent
    params:
      name: Detected
{textwrap.indent(textwrap.dedent(MODEL).strip(), " " * 6)}
"""
    with serve(agent) as client:
        capabilities = get_capabilities(client)
    assert capabilities["identity"]["name"] == "Detected"
    assert "custom" not in capabilities


@pytest.mark.parametrize(
    ("props", "expected"),
    [(None, "None"), ({"effort": "high"}, "high"), ({"effort": "huge"}, "None"), ("high", "None")],
)
def test_effort_reaches_the_model(serve: Any, props: Any, expected: str) -> None:
    agent = f"""\
cls_or_fn: ravnar_nebari_chat.ChatAgent
params:
  effort_levels: [low, high]
  agent:
    cls_or_fn: {__name__}.make_echo_agent
"""
    with serve(agent) as client:
        thread = client.post("/api/threads", json={"agentId": "test"}).raise_for_status().json()
        message = {"id": "u1", "role": "user", "content": [{"type": "text", "text": "Hi"}]}
        run = client.post(f"/api/threads/{thread['id']}/runs", json={"messages": [message], "forwardedProps": props})
    assert f"effort={expected}" in run.raise_for_status().text
