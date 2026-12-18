"""Tests that start the server from a YAML config, as a deployment does."""

import textwrap
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import ag_ui.core
import pydantic_ai
import pytest
from fastapi.testclient import TestClient
from pydantic_ai.messages import ModelRequest, ModelResponse, TextPart, UserPromptPart
from pydantic_ai.models.function import AgentInfo, FunctionModel
from pydantic_ai.profiles import ModelProfile
from ravnar import Ravnar

from ravnar_nebari_chat._chat_agent import get_sources, recall_sources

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


def get_tool_names(capabilities: dict[str, Any]) -> list[str]:
    return [tool["name"] for tool in capabilities.get("tools", {}).get("items") or []]


TOOLS = """\
      capabilities:
        - cls_or_fn: pydantic_ai.capabilities.WebSearch
        - cls_or_fn: pydantic_ai.capabilities.ImageGeneration
"""


@pytest.mark.parametrize("declared", ["", "  capabilities:\n    identity:\n      name: Claude\n"])
def test_provider_tools_are_listed(serve: Any, declared: str) -> None:
    # ravnar lists only the tools that run on the server, and none at all when
    # the capabilities come from YAML.
    agent = f"""\
cls_or_fn: ravnar_nebari_chat.ChatAgent
params:
  agent:
    cls_or_fn: pydantic_ai.Agent
    params:
{textwrap.indent(textwrap.dedent(MODEL).strip(), " " * 6)}
{TOOLS}{declared}"""
    with serve(agent) as client:
        capabilities = get_capabilities(client)
    assert get_tool_names(capabilities) == ["web_search", "image_generation"]
    assert capabilities["tools"]["supported"] is True


def test_an_agent_without_provider_tools_lists_none(serve: Any) -> None:
    agent = f"""\
cls_or_fn: ravnar_nebari_chat.ChatAgent
params:
  agent:
    cls_or_fn: pydantic_ai.Agent
    params:
{textwrap.indent(textwrap.dedent(MODEL).strip(), " " * 6)}
"""
    with serve(agent) as client:
        assert get_tool_names(get_capabilities(client)) == []


def cite(url: Any, title: Any = None) -> dict[str, Any]:
    return {"type": "url_citation", "url_citation": {"url": url, "title": title, "content": "text"}}


def respond(annotations: Any) -> ModelResponse:
    return ModelResponse(parts=[TextPart("answer")], provider_details={"annotations": annotations})


def test_sources_are_read_from_the_responses() -> None:
    messages = [
        ModelRequest(parts=[UserPromptPart("question")]),
        respond([cite("https://a.example/1", " First "), cite("https://b.example", None)]),
        ModelResponse(parts=[TextPart("no details")]),
        respond([cite("https://a.example/1", "Again"), cite("http://c.example", "x" * 500)]),
    ]
    assert get_sources(messages) == [
        {"url": "https://a.example/1", "title": "First"},
        {"url": "https://b.example"},
        {"url": "http://c.example", "title": "x" * 200},
    ]


@pytest.mark.parametrize(
    "annotations",
    [
        None,
        "https://a.example",
        ["https://a.example", {"type": "file"}, {"url_citation": "https://a.example"}],
        # The UI makes a link of each source.
        [cite("javascript:alert(1)"), cite("data:text/html,x"), cite("/relative"), cite(None), cite(7)],
    ],
)
def test_sources_skip_what_is_not_a_web_page(annotations: Any) -> None:
    assert get_sources([respond(annotations)]) == []


def test_sources_are_capped() -> None:
    cited = [cite(f"https://a.example/{index}") for index in range(50)]
    assert len(get_sources([respond(cited)])) == 20


def sources_activity(content: Any) -> ag_ui.core.ActivityMessage:
    return ag_ui.core.ActivityMessage(id="s", activity_type="application/json+sources", content=content)


def test_the_model_is_told_which_answers_used_a_search() -> None:
    sources = sources_activity({"sources": [{"url": "https://a.example", "title": "A"}, {"url": "https://b.example"}]})
    history = [
        ag_ui.core.UserMessage(id="u", content="What is new?"),
        ag_ui.core.AssistantMessage(id="a", content="Version 2\nis out. " + "More. " * 40),
        ag_ui.core.ActivityMessage(id="c", activity_type="application/json+echart", content={}),
        sources,
        ag_ui.core.UserMessage(id="u2", content="And before that?"),
        ag_ui.core.AssistantMessage(id="a2", content="Version 1."),
        ag_ui.core.UserMessage(id="u3", content="Thanks"),
    ]

    instructions = recall_sources(history)

    assert instructions is not None
    lines = instructions.splitlines()
    assert "Do not say that you did not search" in lines[0]
    assert len(lines) == 2
    assert lines[1].startswith('- The answer that starts with "Version 2 is out. More. More.')
    assert lines[1].endswith("used these pages: https://a.example, https://b.example")
    assert "Version 1" not in instructions


@pytest.mark.parametrize("content", [{}, {"sources": []}, {"sources": "x"}, {"sources": [{"title": "No address"}, 7]}])
def test_sources_with_no_pages_add_no_instructions(content: Any) -> None:
    answer = ag_ui.core.AssistantMessage(id="a", content="Hello")
    assert recall_sources([answer, sources_activity(content)]) is None


def test_sources_with_no_answer_add_no_instructions() -> None:
    question = ag_ui.core.UserMessage(id="u", content="Hi")
    assert recall_sources([question, sources_activity({"sources": [{"url": "https://a.example"}]})]) is None
    assert recall_sources([question]) is None
