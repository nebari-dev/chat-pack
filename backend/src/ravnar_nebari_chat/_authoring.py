"""Agents that users write in the chat UI.

The UI registers them through ravnar's dynamic agents endpoint, which imports a
factory by name and calls it with the request's params. `make_authored_agent` is
that factory. It takes plain values only, so the UI does not need to know how
pydantic-ai is put together.

No secret passes through the UI. A provider's API key comes from the environment
variable pydantic-ai reads for it. A key for a custom endpoint or a token for a
tool server is named in the spec and read from an environment variable that an
operator sets, with the prefix in `SECRET_ENV_PREFIX`.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Annotated, Any, Literal

import ag_ui.core
import pydantic
import pydantic_ai
from _ravnar.schema import QuickPrompt
from fastapi import HTTPException
from pydantic.alias_generators import to_camel
from pydantic_ai.capabilities import MCP, ImageGeneration, WebSearch
from pydantic_ai.exceptions import UserError
from pydantic_ai.models import Model, infer_model
from pydantic_ai.native_tools import AbstractNativeTool, ImageGenerationTool, WebSearchTool
from pydantic_ai.settings import ModelSettings, ThinkingEffort

from ._chat_agent import DEFAULT_MAX_IMAGE_BYTES, ChatAgent

logger = logging.getLogger(__name__)

# Only variables with this prefix can be named in a spec. Without it, a user could
# send any secret of the server, such as a database password, to a URL they pick.
SECRET_ENV_PREFIX = "NEBARI_CHAT_SECRET_"

# The name of a secret, without the prefix. It is upper-cased before it is looked up.
SecretName = Annotated[str, pydantic.Field(pattern=r"^[A-Za-z0-9_]+$", max_length=64)]


class _Spec(pydantic.BaseModel):
    # The UI sends camelCase. A YAML config can use snake_case.
    model_config = pydantic.ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class ModelSettingsSpec(_Spec):
    """The sampling settings sent with each model request. Unset ones use the provider's default."""

    temperature: float | None = pydantic.Field(default=None, ge=0, le=2)
    max_tokens: int | None = pydantic.Field(default=None, ge=1)
    top_p: float | None = pydantic.Field(default=None, ge=0, le=1)
    top_k: int | None = pydantic.Field(default=None, ge=1)
    seed: int | None = None
    presence_penalty: float | None = pydantic.Field(default=None, ge=-2, le=2)
    frequency_penalty: float | None = pydantic.Field(default=None, ge=-2, le=2)
    stop_sequences: list[str] | None = None
    parallel_tool_calls: bool | None = None
    timeout: float | None = pydantic.Field(default=None, gt=0)
    thinking: ThinkingEffort | None = None


class McpServerSpec(_Spec):
    """An MCP server whose tools the agent can call."""

    url: pydantic.HttpUrl
    # The secret that holds the bearer token for the server.
    token_secret: SecretName | None = None
    headers: dict[str, str] | None = None
    tool_prefix: str | None = None
    allowed_tools: list[str] | None = None


class WebToolSpec(_Spec):
    """The limits for web search."""

    allowed_domains: list[str] | None = None
    blocked_domains: list[str] | None = None
    max_uses: int | None = pydantic.Field(default=None, ge=1)


class QuickPromptSpec(_Spec):
    """A question to suggest to new users."""

    title: str = pydantic.Field(min_length=1)
    description: str | None = None
    prompt: str = pydantic.Field(min_length=1)


class AgentSpec(_Spec):
    """Everything a user can set when writing an agent in the UI."""

    name: str = pydantic.Field(min_length=1, max_length=80)
    description: str | None = None
    category: Literal["data", "general"] | None = None
    author: str | None = None
    # Whether the UI treats the agent as one a user added, which they can delete. Turn it off for an agent that was
    # moved to the config file.
    authored: bool = True

    # A pydantic-ai model id, such as "openrouter:anthropic/claude-sonnet-5.5".
    model: str = pydantic.Field(min_length=1)
    # Set for an OpenAI-compatible server. `model` is then the name that server knows.
    base_url: pydantic.HttpUrl | None = None
    # The secret that holds the API key for `base_url`.
    api_key_secret: SecretName | None = None

    instructions: str | None = None
    settings: ModelSettingsSpec = pydantic.Field(default_factory=ModelSettingsSpec)
    # None lets the chat agent decide from what the model supports.
    effort_levels: list[ThinkingEffort] | None = None

    web_search: bool | WebToolSpec = False
    image_generation: bool = False
    mcp_servers: list[McpServerSpec] = pydantic.Field(default_factory=list)

    quick_prompts: list[QuickPromptSpec] = pydantic.Field(default_factory=list)

    retries: int | None = pydantic.Field(default=None, ge=0, le=10)
    tool_timeout: float | None = pydantic.Field(default=None, gt=0)
    max_image_bytes: int = pydantic.Field(default=DEFAULT_MAX_IMAGE_BYTES, ge=1)


def _reject(detail: str) -> HTTPException:
    # ravnar calls the factory inside the request, so this reaches the UI as the response.
    return HTTPException(status_code=422, detail=detail)


def _format_errors(error: pydantic.ValidationError) -> str:
    return "; ".join(f"{'.'.join(str(loc) for loc in e['loc']) or 'agent'}: {e['msg']}" for e in error.errors())


def _read_secret(name: str | None) -> str | None:
    """Read a secret that an operator set in the environment of the server."""
    if not name:
        return None
    variable = SECRET_ENV_PREFIX + name.upper()
    value = os.environ.get(variable)
    if not value:
        raise _reject(
            f'The server has no secret named "{name.upper()}". Ask an administrator to set {variable} on the backend.'
        )
    return value


def _make_model(spec: AgentSpec) -> Model:
    if spec.base_url is not None:
        from pydantic_ai.models.openai import OpenAIChatModel
        from pydantic_ai.providers.openai import OpenAIProvider

        # Local servers often need no key, but the client refuses an empty one.
        provider = OpenAIProvider(base_url=str(spec.base_url), api_key=_read_secret(spec.api_key_secret) or "none")
        return OpenAIChatModel(spec.model, provider=provider)

    if ":" not in spec.model:
        raise _reject('model: Start with the provider, such as "openrouter:anthropic/claude-sonnet-5.5".')
    try:
        return infer_model(spec.model)
    except (UserError, ImportError, ValueError) as error:
        # pydantic-ai explains a missing key with advice for someone writing code.
        missing_key = re.search(r"Set the `(\w+)` environment variable", str(error))
        if missing_key:
            raise _reject(
                f"model: The server has no API key for this provider ({missing_key[1]} is not set). "
                "Ask an administrator to add it, or use a custom endpoint."
            ) from error
        raise _reject(f"model: {error}") from error


def _web_params(value: bool | WebToolSpec) -> dict[str, Any]:
    return {} if isinstance(value, bool) else value.model_dump(exclude_none=True)


def _check_built_in_tools(spec: AgentSpec, model: Model) -> None:
    """Reject a built-in tool that the model cannot run.

    These tools run at the model provider, and each provider has only some of them. pydantic-ai finds out on the
    first request, so without this check the agent would be added and then fail in every chat.
    """
    wanted: list[tuple[str, type[AbstractNativeTool], bool]] = [
        ("Web search", WebSearchTool, bool(spec.web_search)),
        ("Image generation", ImageGenerationTool, spec.image_generation),
    ]
    supported = model.profile.get("supported_native_tools", frozenset())
    missing = [label for label, tool, enabled in wanted if enabled and tool not in supported]
    if not missing:
        return

    labels = {WebSearchTool: "web search", ImageGenerationTool: "image generation"}
    available = sorted(label for tool, label in labels.items() if tool in supported)
    offer = f"It can use {' and '.join(available)}." if available else "It has no built-in tools."
    raise _reject(
        f"{' and '.join(missing)} cannot be used with this model. {offer} Turn the tool off or pick another model."
    )


def _make_capabilities(spec: AgentSpec, model: Model) -> list[Any]:
    _check_built_in_tools(spec, model)
    capabilities: list[Any] = []
    if spec.web_search:
        capabilities.append(WebSearch(**_web_params(spec.web_search)))
    if spec.image_generation:
        capabilities.append(ImageGeneration())
    for server in spec.mcp_servers:
        capabilities.append(
            MCP(
                str(server.url),
                authorization_token=_read_secret(server.token_secret),
                headers=server.headers or None,
                tool_prefix=server.tool_prefix or None,
                allowed_tools=server.allowed_tools or None,
            )
        )
    return capabilities


class AuthoredAgent(ChatAgent):
    """A chat agent built from an `AgentSpec`."""

    def __init__(self, agent: pydantic_ai.Agent, *, spec: AgentSpec) -> None:
        """Wrap the pydantic-ai agent built for a spec."""
        super().__init__(
            agent,
            quick_prompts=[QuickPrompt(**prompt.model_dump()) for prompt in spec.quick_prompts],
            max_image_bytes=spec.max_image_bytes,
            effort_levels=spec.effort_levels,
        )
        self._spec = spec

    def _identity(self) -> ag_ui.core.IdentityCapabilities:
        metadata: dict[str, Any] = {"authored": True} if self._spec.authored else {}
        if self._spec.category is not None:
            metadata["category"] = self._spec.category
        if self._spec.author:
            metadata["author"] = self._spec.author
        return ag_ui.core.IdentityCapabilities(
            name=self._spec.name,
            description=self._spec.description or None,
            type="pydantic-ai",
            metadata=metadata or None,
        )

    async def setup(self) -> None:  # type: ignore[override]
        """Detect the capabilities, such as the tools of the MCP servers."""
        try:
            await super().setup()
        except Exception as error:
            # ravnar lists the agent before it calls setup, and listing an agent
            # with no capabilities fails for every user. Leave valid ones behind.
            self._capabilities = ag_ui.core.AgentCapabilities(
                identity=self._identity(), transport=ag_ui.core.TransportCapabilities(streaming=True)
            )
            logger.warning("An authored agent failed to start", exc_info=True)
            raise _reject(f"The agent could not start. Check its tool servers. ({error})") from error

        # Keep the detected capabilities and add what only the spec knows.
        self._capabilities = self._capabilities.model_copy(update={"identity": self._identity()})


def make_authored_agent(**spec: Any) -> AuthoredAgent:
    """Build an agent from the values a user entered in the UI.

    Args:
        **spec: The fields of `AgentSpec`, in camelCase or snake_case.

    Raises:
        HTTPException: With status 422 and a message for the user if the spec is not valid.
    """
    try:
        parsed = AgentSpec.model_validate(spec)
    except pydantic.ValidationError as error:
        raise _reject(_format_errors(error)) from error

    model = _make_model(parsed)
    settings = parsed.settings.model_dump(exclude_none=True)
    agent: pydantic_ai.Agent = pydantic_ai.Agent(
        model,
        name=parsed.name,
        description=parsed.description or None,
        instructions=parsed.instructions or None,
        model_settings=ModelSettings(**settings) if settings else None,  # type: ignore[typeddict-item]
        retries=parsed.retries,
        tool_timeout=parsed.tool_timeout,
        capabilities=_make_capabilities(parsed, model),
    )
    return AuthoredAgent(agent, spec=parsed)
