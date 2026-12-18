from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

from ravnar.authenticators import ALL_PERMISSIONS, BearerTokenAuthenticator, OIDCTokenValidator, User

# Adding an agent means importing and calling code on the server, so these two
# are not for every user.
AGENT_AUTHOR_PERMISSIONS = frozenset({"agents:write", "agents:delete"})


def _read_claim(claims: dict[str, Any], path: str) -> list[str]:
    """Read a list of names from a token claim, such as "groups" or "realm_access.roles"."""
    value: Any = claims
    for key in path.split("."):
        if not isinstance(value, dict):
            return []
        value = value.get(key)
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str)]


def grant_agent_authoring(
    validate: Callable[[str], User], *, groups: str | Sequence[str], claim: str = "groups"
) -> Callable[[str], User]:
    """Wrap a token validator so that members of some groups can add and delete agents.

    Args:
        validate: The validator that checks the token and returns the user.
        groups: The groups whose members get the permissions, as a list or separated by commas. Nobody gets them if
            it is empty.
        claim: The token claim that lists the groups of a user. Use dots for a nested claim.
    """
    # A config file can only template strings, so a list arrives as one.
    if isinstance(groups, str):
        groups = groups.split(",")
    # Keycloak can send a group as its path, with a leading slash.
    author_groups = {name for group in groups if (name := group.strip().lstrip("/"))}

    def validate_and_grant(token: str) -> User:
        user = validate(token)
        user_groups = {group.strip().lstrip("/") for group in _read_claim(user.data, claim)}
        if author_groups.isdisjoint(user_groups):
            return user
        return user.model_copy(update={"permissions": sorted({*user.permissions, *AGENT_AUTHOR_PERMISSIONS})})

    return validate_and_grant


def keycloak_authenticator(
    *,
    keycloak_url: str,
    realm: str = "nebari",
    agent_author_groups: str | Sequence[str] = (),
    groups_claim: str = "groups",
) -> BearerTokenAuthenticator:
    """Build the authenticator that checks tokens from a Keycloak realm.

    Every user of the realm can chat. Only the members of `agent_author_groups` can add and delete agents.

    Args:
        keycloak_url: The base URL of the Keycloak server.
        realm: The Keycloak realm.
        agent_author_groups: The groups whose members can add and delete agents, as a list or separated by commas.
            Nobody can if it is empty.
        groups_claim: The token claim that lists the groups of a user. Use "realm_access.roles" to go by realm role.
    """
    validator = OIDCTokenValidator(
        issuer=f"{keycloak_url.rstrip('/')}/realms/{realm}",
        default_permissions=sorted(ALL_PERMISSIONS - AGENT_AUTHOR_PERMISSIONS),
    )
    return BearerTokenAuthenticator(grant_agent_authoring(validator, groups=agent_author_groups, claim=groups_claim))
