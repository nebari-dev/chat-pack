import pydantic_ai

# ravnar takes quick prompts but does not export their type.
from _ravnar.schema import QuickPrompt
from ravnar.agents import PydanticAiAgentWrapper


class DataAgent(PydanticAiAgentWrapper):
    """An agent that the UI labels as a data agent."""

    def __init__(self, agent: pydantic_ai.Agent, *, description: str, prompts: dict[str, str]) -> None:
        """Wrap a pydantic-ai agent.

        Args:
            agent: The agent to wrap.
            description: What the agent does. A description the agent already has wins.
            prompts: The questions to suggest to new users, by title.
        """
        if agent.description is None:
            agent.description = description
        super().__init__(
            agent,
            quick_prompts=[QuickPrompt(title=title, prompt=prompt) for title, prompt in prompts.items()],
        )

    async def setup(self) -> None:  # type: ignore[override]
        # Passing capabilities to the wrapper would turn off its tool detection,
        # so add the category to the detected ones instead.
        await super().setup()
        identity = self._capabilities.identity
        assert identity is not None
        identity.metadata = {**(identity.metadata or {}), "category": "data"}
