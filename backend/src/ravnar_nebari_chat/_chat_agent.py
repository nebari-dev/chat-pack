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

    It shows the images its model generates, and users can pick the model effort.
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
        """Detect the capabilities and add the effort levels to them."""
        await super().setup()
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
        return adapter.run_stream(deps=user, model_settings=self._get_model_settings(input))  # type: ignore[return-value]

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
