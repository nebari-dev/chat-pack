__all__ = ["ChatAgent", "__version__", "demo_agents", "keycloak_authenticator", "make_authored_agent"]

from . import demo_agents
from ._authenticators import keycloak_authenticator
from ._authoring import make_authored_agent
from ._chat_agent import ChatAgent

try:
    from ._version import __version__
except ModuleNotFoundError:
    import warnings

    warnings.warn("ravnar_nebari was not properly installed!", stacklevel=2)
    del warnings

    __version__ = "UNKNOWN"
