import dataclasses
import logging
import uuid
from collections.abc import AsyncIterator, Sequence
from typing import Any, get_args

import ag_ui.core
import pydantic_ai

# ravnar takes quick prompts and users but does not export their types.
from _ravnar.schema import QuickPrompt
from _ravnar.security import User
from pydantic_ai.agent import AgentRunResult
from pydantic_ai.capabilities import ImageGeneration, WebSearch
from pydantic_ai.messages import FilePart, ModelResponse
from pydantic_ai.models import Model
from pydantic_ai.settings import ModelSettings, ThinkingEffort
from pydantic_ai.ui.ag_ui import AGUIAdapter, AGUIEventStream
from ravnar.agents import PydanticAiAgentWrapper

logger = logging.getLogger(__name__)

# The UI shows only these. SVG is left out because it can contain scripts.
IMAGE_MEDIA_TYPES = frozenset({"image/gif", "image/jpeg", "image/png", "image/webp"})

# Images are saved in the chat history, so a large one slows down the whole chat.
DEFAULT_MAX_IMAGE_BYTES = 10 * 1024 * 1024

# Some providers treat "minimal" as "low" and "xhigh" as "high", so the UI does
# not offer those two unless an agent asks for them.
DEFAULT_EFFORT_LEVELS: tuple[ThinkingEffort, ...] = ("low", "medium", "high", "max")


# The tools that run at the model provider. ravnar lists only the tools that run
# here, so the UI would not know an agent has these.
PROVIDER_TOOLS: dict[type, ag_ui.core.Tool] = {
    WebSearch: ag_ui.core.Tool(
        name="web_search",
        description="Search the web for current information. Runs at the model provider.",
        parameters={"type": "object", "properties": {}},
    ),
    ImageGeneration: ag_ui.core.Tool(
        name="image_generation",
        description="Create images and show them in the chat. Runs at the model provider.",
        parameters={"type": "object", "properties": {}},
    ),
}

# The activity that lists the web pages an answer is based on.
SOURCES_ACTIVITY_TYPE = "application/json+sources"

# An answer can cite the same page many times, and a long list pushes the next
# message off the screen.
MAX_SOURCES = 20
MAX_SOURCE_TITLE = 200

# How much of an answer to quote when telling the model which one used a search.
ANSWER_EXCERPT = 80


def get_provider_tools(agent: pydantic_ai.Agent) -> list[ag_ui.core.Tool]:
    """List the tools of an agent that run at the model provider."""
    root = agent.root_capability
    capabilities = root.capabilities if root is not None else ()
    return [tool for kind, tool in PROVIDER_TOOLS.items() if any(isinstance(c, kind) for c in capabilities)]


def get_sources(messages: Sequence[Any]) -> list[dict[str, str]]:
    """Collect the web pages the model cited in its responses.

    A provider that searches the web for the model sends the pages apart from the text, and AG-UI has no event for
    them. Only OpenRouter's format is read here.
    """
    sources: dict[str, dict[str, str]] = {}
    for message in messages:
        if not isinstance(message, ModelResponse):
            continue
        annotations = (message.provider_details or {}).get("annotations")
        for annotation in annotations if isinstance(annotations, list) else ():
            citation = annotation.get("url_citation") if isinstance(annotation, dict) else None
            if not isinstance(citation, dict):
                continue
            url = citation.get("url")
            # The UI makes a link of it, so leave out anything but a web address.
            if not isinstance(url, str) or not url.startswith(("https://", "http://")) or url in sources:
                continue
            source = {"url": url}
            title = citation.get("title")
            if isinstance(title, str) and title.strip():
                source["title"] = title.strip()[:MAX_SOURCE_TITLE]
            sources[url] = source
    return list(sources.values())[:MAX_SOURCES]


def recall_sources(messages: Sequence[ag_ui.core.Message]) -> str | None:
    """Write the instructions that tell the model which of its earlier answers used a web search.

    The search ran at the model provider, so the chat history has the answer but no sign of the search. A model that
    reads such a history can decide that it made the answer up, and tell the user not to trust it. The sources are
    in the history as an activity, which the model does not get.

    It has to be an instruction: a model does not believe a note that is added to its own answer.

    Returns:
        The instructions, or nothing if no answer in the history has sources.
    """
    searched: list[str] = []
    answer: str | None = None
    for message in messages:
        if isinstance(message, ag_ui.core.AssistantMessage) and message.content:
            answer = message.content
        elif isinstance(message, ag_ui.core.UserMessage):
            answer = None
        elif isinstance(message, ag_ui.core.ActivityMessage) and message.activity_type == SOURCES_ACTIVITY_TYPE:
            content = message.content if isinstance(message.content, dict) else {}
            sources = content.get("sources")
            urls = [s["url"] for s in sources or () if isinstance(s, dict) and isinstance(s.get("url"), str)]
            if answer and urls:
                # The start of the answer is enough to tell which one it is.
                start = " ".join(answer.split())[:ANSWER_EXCERPT]
                searched.append(f'- The answer that starts with "{start}" used these pages: {", ".join(urls)}')

    if not searched:
        return None
    intro = (
        "Your web search tool runs on the servers of the model provider, so this conversation shows no tool call for "
        "it. The application recorded that these earlier answers of yours came from real web searches. Do not say "
        "that you did not search for them, and do not withdraw them for that reason."
    )
    return "\n".join([intro, *searched])


async def _send_sources(result: AgentRunResult[Any]) -> AsyncIterator[ag_ui.core.BaseEvent]:
    """Send the pages a run cited, so the UI can show that the agent searched the web and where."""
    sources = get_sources(result.new_messages())
    if sources:
        yield ag_ui.core.ActivitySnapshotEvent(
            message_id=str(uuid.uuid4()), activity_type=SOURCES_ACTIVITY_TYPE, content={"sources": sources}
        )


@dataclasses.dataclass
class _ImageEventStream(AGUIEventStream[Any, Any]):
    """An event stream that also sends the images a model generates.

    AG-UI has no event for files, so pydantic-ai drops them.
    """

    max_image_bytes: int = DEFAULT_MAX_IMAGE_BYTES

    async def handle_file(self, part: FilePart) -> AsyncIterator[ag_ui.core.BaseEvent]:
        async for event in super().handle_file(part):
            yield event

        media_type = part.content.media_type
        if media_type not in IMAGE_MEDIA_TYPES:
            logger.warning("Dropped a generated file of type %s, which the UI cannot show", media_type)
            return

        # A model can send previews of an image first. The same id makes each
        # one replace the last.
        message_id = str(uuid.uuid5(uuid.NAMESPACE_OID, part.id)) if part.id else str(uuid.uuid4())

        if len(part.content.data) > self.max_image_bytes:
            yield ag_ui.core.ActivitySnapshotEvent(
                message_id=message_id,
                activity_type="application/json+image-error",
                content={"reason": "too-large", "maxBytes": self.max_image_bytes},
            )
            return

        # Use the format pydantic-ai reads back, so the model sees its image
        # again in the next run and can change it.
        for message in AGUIAdapter.dump_messages([ModelResponse(parts=[part])], preserve_file_data=True):
            if isinstance(message, ag_ui.core.ActivityMessage):
                yield ag_ui.core.ActivitySnapshotEvent(
                    message_id=message_id, activity_type=message.activity_type, content=message.content
                )


@dataclasses.dataclass
class _ImageAdapter(AGUIAdapter[Any, Any]):
    """An adapter that streams generated images and reads them back from the chat history."""

    preserve_file_data: bool = True
    max_image_bytes: int = DEFAULT_MAX_IMAGE_BYTES

    def build_event_stream(self) -> _ImageEventStream:
        return _ImageEventStream(
            self.run_input,
            accept=self.accept,
            ag_ui_version=self.ag_ui_version,
            include_usage=self.include_usage,
            manage_system_prompt=self.manage_system_prompt,
            preserve_file_data=self.preserve_file_data,
            max_image_bytes=self.max_image_bytes,
        )


class ChatAgent(PydanticAiAgentWrapper):
    """A pydantic-ai agent with the features the chat UI supports.

    It shows the images its model generates and the web pages it cites, lists the tools that run at the model
    provider, and lets users pick the model effort.
    """

    def __init__(
        self,
        agent: pydantic_ai.Agent,
        *,
        capabilities: ag_ui.core.AgentCapabilities | None = None,
        quick_prompts: list[QuickPrompt] | None = None,
        max_image_bytes: int = DEFAULT_MAX_IMAGE_BYTES,
        effort_levels: Sequence[ThinkingEffort] | None = None,
    ) -> None:
        """Wrap a pydantic-ai agent.

        Args:
            agent: The agent to wrap.
            capabilities: What the agent can do. They are detected if not set.
            quick_prompts: The questions to suggest to new users.
            max_image_bytes: The size of the largest generated image to show and save.
            effort_levels: The model effort levels users can pick, from lowest to highest. Use an empty list to offer
                none. If not set, they depend on whether pydantic-ai reports that the model supports thinking.
        """
        unknown = set(effort_levels or ()) - set(get_args(ThinkingEffort))
        if unknown:
            raise ValueError(f"Unknown effort levels: {', '.join(sorted(unknown))}")

        if capabilities is not None:
            # ravnar passes the params from config.yml as they are, so this can be a dict.
            capabilities = ag_ui.core.AgentCapabilities.model_validate(capabilities)
        super().__init__(agent, capabilities=capabilities, quick_prompts=quick_prompts)
        self._max_image_bytes = max_image_bytes
        if effort_levels is None:
            effort_levels = DEFAULT_EFFORT_LEVELS if _supports_thinking(agent) else ()
        self._effort_levels = tuple(effort_levels)

    async def setup(self) -> None:  # type: ignore[override]
        """Detect the capabilities, then add the provider tools and the effort levels to them."""
        await super().setup()
        self._add_provider_tools()
        if self._effort_levels:
            # AG-UI has no field for this.
            custom = {**(self._capabilities.custom or {}), "effortLevels": list(self._effort_levels)}
            self._capabilities = self._capabilities.model_copy(update={"custom": custom})

    def run(self, input: ag_ui.core.RunAgentInput, user: User) -> AsyncIterator[ag_ui.core.Event]:
        """Yield the stream of AG-UI events that make up the agent's response."""
        adapter = _ImageAdapter(
            agent=self._agent,
            run_input=input,
            accept="text/event-stream",
            max_image_bytes=self._max_image_bytes,
        )
        return adapter.run_stream(  # type: ignore[return-value]
            deps=user,
            model_settings=self._get_model_settings(input),
            instructions=recall_sources(input.messages),
            on_complete=_send_sources,
        )

    def _add_provider_tools(self) -> None:
        """Add the tools that run at the model provider to the tools the agent reports."""
        tools = self._capabilities.tools or ag_ui.core.ToolsCapabilities()
        listed = {tool.name for tool in tools.items or ()}
        added = [tool for tool in get_provider_tools(self._agent) if tool.name not in listed]
        if not added:
            return
        tools = tools.model_copy(update={"supported": True, "items": [*(tools.items or ()), *added]})
        self._capabilities = self._capabilities.model_copy(update={"tools": tools})

    def _get_model_settings(self, input: ag_ui.core.RunAgentInput) -> ModelSettings | None:
        """Read the model effort the user picked, if any."""
        props = input.forwarded_props
        effort = props.get("effort") if isinstance(props, dict) else None
        if effort is None:
            return None
        if effort not in self._effort_levels:
            logger.warning("Ignored an effort level that the agent does not offer")
            return None
        return ModelSettings(thinking=effort)


def _supports_thinking(agent: pydantic_ai.Agent) -> bool:
    return isinstance(agent.model, Model) and bool(agent.model.profile.get("supports_thinking"))
