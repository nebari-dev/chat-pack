"""Tests for who can add and delete agents."""

from typing import Any

import pytest
from ravnar.authenticators import ALL_PERMISSIONS, User

from ravnar_nebari_chat._authenticators import AGENT_AUTHOR_PERMISSIONS, grant_agent_authoring

CHAT_PERMISSIONS = sorted(ALL_PERMISSIONS - AGENT_AUTHOR_PERMISSIONS)


def permissions(claims: dict[str, Any], **options: Any) -> set[str]:
    """Get the permissions of a user whose token has the given claims."""

    def validate(_token: str) -> User:
        return User(id="ada", permissions=CHAT_PERMISSIONS, data=claims)

    return set(grant_agent_authoring(validate, **options)("token").permissions)


@pytest.mark.parametrize(
    ("claims", "options"),
    [
        ({"groups": ["authors"]}, {"groups": ["authors"]}),
        ({"groups": ["/authors", "users"]}, {"groups": ["authors"]}),
        ({"groups": ["authors"]}, {"groups": ["/authors"]}),
        ({"groups": ["team/authors"]}, {"groups": ["/team/authors"]}),
        ({"groups": ["b"]}, {"groups": ["a", "b"]}),
        ({"groups": ["b"]}, {"groups": "a, b"}),
        ({"groups": ["/b"]}, {"groups": "/a,/b"}),
        ({"realm_access": {"roles": ["author"]}}, {"groups": ["author"], "claim": "realm_access.roles"}),
    ],
)
def test_members_can_add_and_delete_agents(claims: dict[str, Any], options: dict[str, Any]) -> None:
    assert permissions(claims, **options) == ALL_PERMISSIONS


@pytest.mark.parametrize(
    ("claims", "options"),
    [
        ({"groups": ["authors"]}, {"groups": []}),
        ({"groups": ["authors"]}, {"groups": ""}),
        ({"groups": ["", "/"]}, {"groups": ","}),
        ({"groups": ["a"]}, {"groups": "authors"}),
        ({"groups": ["users"]}, {"groups": ["authors"]}),
        ({"groups": ["team/authors"]}, {"groups": ["authors"]}),
        ({}, {"groups": ["authors"]}),
        ({"groups": "authors"}, {"groups": ["authors"]}),
        ({"groups": [1, None]}, {"groups": ["authors"]}),
        ({"realm_access": "authors"}, {"groups": ["authors"], "claim": "realm_access.roles"}),
        ({"roles": ["authors"]}, {"groups": ["authors"]}),
    ],
)
def test_everyone_else_can_only_chat(claims: dict[str, Any], options: dict[str, Any]) -> None:
    assert permissions(claims, **options) == set(CHAT_PERMISSIONS)
