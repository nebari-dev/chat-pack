---
title: Agents & models
description: How the backend declares agents in config.yml, what ships as demos, and how to add your own.
---

The backend is [Ravnar](https://github.com/nebari-dev/ravnar) plus a small Python package
(`ravnar_nebari_chat`). Ravnar supplies the server, the AG-UI endpoints, and thread history; the
pack supplies a Keycloak authenticator, demo agent factories, and the tools those agents call.

Which agents exist — and therefore what the UI's picker offers — is entirely a matter of
configuration. No frontend change is ever needed to add one.

## The config file

Ravnar deep-merges YAML from, in increasing precedence: `/etc/ravnar/config.{yml,yaml}`,
`~/.config/ravnar/config.{yml,yaml}`, `./config.{yml,yaml}` in the working directory, and finally
the file named by `$RAVNAR_CONFIG`.

| Where you run | What is read |
| --- | --- |
| Locally (`uv run ravnar serve` in `backend/`) | A `config.yml` you write in `backend/`. It is gitignored, so a fresh clone has none — create it before starting the server. |
| In the container | `/etc/ravnar/config.yml` baked into the image, which contains only `server.hostname: 0.0.0.0`. |
| Under the Helm chart | The baked file, plus `/var/ravnar/helm/config.yaml` via `RAVNAR_CONFIG` — rendered by the chart from `config.inline` and the Keycloak authenticator. |

No agent declarations ship anywhere. The demo agents' *code* is in the image
(`ravnar_nebari_chat.demo_agents`), but every deployment supplies its own declarations — locally
through `backend/config.yml`, on a cluster through `config.inline`. See
[Helm values](/helm-values/#backend-config).

Top-level sections Ravnar understands:

| Section | Purpose |
| --- | --- |
| `server` | `hostname` (default `127.0.0.1`) and `port` (default `8000`). |
| `security` | `authenticator` (see [below](#authentication)) and `cors.allowed_origins` / `cors.allowed_headers`. |
| `storage` | `enabled`, `database.dsn`, and `files.path` — threads, runs, messages, and uploads. |
| `agents` | `static` (declared agents) and `dynamic` (user-defined agents at runtime). |
| `observability` | Logging and OpenTelemetry tracing span processors. |

## How an agent is declared

Every constructible object in `config.yml` uses the same shape: a dotted import path in
`cls_or_fn` and its keyword arguments in `params`. The shape nests, so a model is built inside a
provider is built inside an agent:

```yaml
agents:
  dynamic:
    enabled: true
  static:
    claude:                                     # the agent id used in URLs and the API
      cls_or_fn: ravnar_nebari_chat.ChatAgent
      params:
        agent:
          cls_or_fn: pydantic_ai.Agent
          params:
            model:
              cls_or_fn: pydantic_ai.models.openrouter.OpenRouterModel
              params:
                model_name: anthropic/claude-sonnet-4.6
                provider:
                  cls_or_fn: pydantic_ai.providers.openrouter.OpenRouterProvider
                  params:
                    api_key: "{{ OPENROUTER_API_KEY }}"
        capabilities:
          identity:
            name: "Chat Agent (Claude Sonnet 4.6)"
            provider: "Anthropic"
            description: "A general-purpose chat agent."
            metadata:
              category: general                 # optional: general or data
        quick_prompts:                          # optional
          - title: "Plan a project"
            prompt: "Help me break a project into steps."
```

- **`cls_or_fn`** may be a class *or* a factory function — anything importable that returns a
  Ravnar `Agent`. That is the seam your own agents plug into.
- **`ravnar_nebari_chat.ChatAgent`** is Ravnar's `PydanticAiAgentWrapper` plus support for images the
  model generates and a [model effort](#model-effort) menu. It takes the same params, so an existing
  agent only needs the new `cls_or_fn`. See [Images](/tools/#images).
- **`{{ VAR }}`** placeholders are resolved from the backend process environment, so secrets stay
  out of the config. Under Helm they must be escaped — see
  [Install](/getting-started/#install).
- **`capabilities.identity`** is what the UI shows in the agent picker, the Agents page, and the home
  page. Give each agent a name a user would recognize.
- **`capabilities.identity.metadata.category`** is `data` for an agent that answers from a data source
  or `general` for a plain model. The Agents page labels agents as "Data agent" or "General model" and
  filters by it. If no agent declares a category, the page filters by whether agents have tools.
- **`capabilities.multimodal.input`** controls which files users can attach: set `image`, `audio`,
  `video`, `pdf`, or `file` (`.txt`, `.csv`, and `.md`) to `true`. Without it, users can attach `.txt`,
  `.csv`, and `.md` files. If nothing is set to `true`, the chat hides the attach button.
- **`quick_prompts`** are the questions the home page suggests to a user with no chats yet. Each has a
  `title` and a `prompt`. The page shows up to three, starting with the pinned agents.

> **Setting `capabilities` turns off tool detection.** Without it, Ravnar reads the name,
> description, and tools from the pydantic-ai agent. With it, the UI knows only what you list, so an
> agent with tools shows "No tools". To add a category to an agent with tools, extend the detected
> capabilities in your factory, as
> [`demo_agents/_data_agent.py`](https://github.com/nebari-dev/nebari-chat-pack/blob/main/backend/src/ravnar_nebari_chat/demo_agents/_data_agent.py)
> does.

At least one static agent must be configured, or `agents.dynamic.enabled` must be `true`;
otherwise the server refuses to start. With neither set, Ravnar falls back to a single `default`
placeholder agent that only replies with a canned message.

## Model effort

With `ravnar_nebari_chat.ChatAgent`, users can pick how much the model thinks from the **Effort** menu
in the message box. The choice applies from the next message, can change at any point in a chat, and is
saved in the browser for that chat. **Default** leaves the agent's own settings alone.

The menu offers `low`, `medium`, `high`, and `max` if pydantic-ai reports that the model supports
thinking. It reports that for every OpenRouter model, including ones that do not think. Set
`effort_levels` to choose the levels, or to an empty list to hide the menu:

```yaml
      cls_or_fn: ravnar_nebari_chat.ChatAgent
      params:
        effort_levels: [low, medium, high]      # or [] to hide the menu
        agent:
          ...
```

The levels are `minimal`, `low`, `medium`, `high`, `xhigh`, and `max`. Providers do not all tell them
apart: for OpenRouter, pydantic-ai sends `minimal` as `low` and `xhigh` as `high`.

To set the default effort for an agent, use `model_settings: { thinking: low }` on the
`pydantic_ai.Agent`. Do not use a provider setting such as `openai_reasoning_effort`, which overrides
what the user picks.

## The demo agent factories

Two agent factories ship in the package as worked examples of the pattern. Both take a
pydantic-ai `agent` plus a `database_url`, attach a system prompt, and register the database and
visualization tools described in [Tools](/tools/). Both also set a description, quick prompts, and the
`data` category. Set `description` on the `pydantic_ai.Agent` to replace the built-in one:

| Factory | What the agent does |
| --- | --- |
| `ravnar_nebari_chat.demo_agents._austin_permits.make_austin_permits_agent` | Answers questions about a Postgres database of Austin building permits: reads the schema, writes SQL, then renders the results as charts and maps. |
| `ravnar_nebari_chat.demo_agents._sbir_awards.make_sbir_awards_agent` | The same shape over a database of SBIR awards. |

```yaml
agents:
  static:
    austin-permits:
      cls_or_fn: ravnar_nebari_chat.demo_agents._austin_permits.make_austin_permits_agent
      params:
        agent:
          cls_or_fn: pydantic_ai.Agent
          params:
            name: "Austin Permits Agent"
            model:
              cls_or_fn: pydantic_ai.models.openrouter.OpenRouterModel
              params:
                model_name: anthropic/claude-sonnet-4.6
                provider:
                  cls_or_fn: pydantic_ai.providers.openrouter.OpenRouterProvider
                  params:
                    api_key: "{{ OPENROUTER_API_KEY }}"
        database_url: "postgresql+psycopg://user:pass@host:5432/austin_permits"
```

They are demonstrations, not something to deploy as-is — each needs a database you point it at,
with a role that can only read. Copy the pattern, not the agent.

## Adding your own agent

An agent factory takes whatever params you declare and returns a Ravnar `Agent`. The demo
factories follow this shape:

```python
# my_agents/support.py
from pydantic_ai import Agent
from ravnar_nebari_chat import ChatAgent


def make_support_agent(agent: Agent, *, docs_url: str) -> ChatAgent:
    if agent.name is None:
        agent.name = "Support Agent"

    @agent.system_prompt
    def system_prompt() -> str:
        return f"You answer support questions. Authoritative docs live at {docs_url}."

    @agent.tool_plain
    async def lookup_ticket(ticket_id: str) -> dict:
        """Look up a support ticket by id."""
        ...

    return ChatAgent(agent)
```

Reference it by dotted path:

```yaml
agents:
  static:
    support:
      cls_or_fn: my_agents.support.make_support_agent
      params:
        agent:
          cls_or_fn: pydantic_ai.Agent
          params:
            name: "Support Agent"
            model:
              cls_or_fn: pydantic_ai.models.openrouter.OpenRouterModel
              params:
                model_name: anthropic/claude-sonnet-4.6
                provider:
                  cls_or_fn: pydantic_ai.providers.openrouter.OpenRouterProvider
                  params:
                    api_key: "{{ OPENROUTER_API_KEY }}"
        docs_url: https://docs.example.com
```

Restart the server and `support` appears in the picker.

### Getting your code onto the server

Two options, in increasing order of commitment:

- **Mount it as a plugin.** The backend image sets `RAVNARPATH=/var/ravnar/plugins`; every path
  in `RAVNARPATH` is prepended to `sys.path` before the config is parsed. Mount a ConfigMap or
  volume containing your module there (`ravnar.extraVolumes` / `ravnar.extraVolumeMounts`) and
  the dotted path resolves — no image build.
- **Bake it into an image.** Add your package to `backend/pyproject.toml` dependencies (or the
  source tree) and build from `backend/Dockerfile`. This is the right answer once the agent has
  real dependencies of its own.

### Using another model provider

Nothing about the pack is tied to OpenRouter — it is just what the demo config uses. Any
pydantic-ai model class works: swap `cls_or_fn` for
`pydantic_ai.models.anthropic.AnthropicModel`, `pydantic_ai.models.openai.OpenAIChatModel`, or a
self-hosted OpenAI-compatible endpoint, and pass that provider's key through the same `{{ VAR }}`
placeholder mechanism. To point at models served on the same cluster, give the provider the
in-cluster base URL.

## Dynamic agents

`agents.dynamic.enabled: true` lets users define agents at runtime rather than only in config.
`agents.dynamic.allowed_env_vars` limits which environment variables such an agent may read —
leave it empty unless you have a reason to widen it, since a dynamic agent is user-supplied
configuration running in your backend. The frontend surfaces the flag as
`dynamicAgentsEnabled` from `GET /api/config`.

### Adding agents in the UI

With dynamic agents on, members of the groups in `keycloak.agentAuthorGroups` get a **New agent**
button on the Agents page. The form sets the model, instructions, tools, MCP servers, suggested
prompts, and model settings. A JSON mode takes any agent in the same `cls_or_fn` and `params`
shape as this file.

Know these limits before you rely on it:

- An added agent is visible to every user.
- Ravnar keeps added agents in memory. They are gone after a restart, and with more than one
  backend replica an agent exists only on the pod that took the request.
- Ravnar does not return how an agent was built, so its settings are saved in the author's
  browser. That browser registers the agent again the next time the author opens the app. Only
  that browser can edit it.

Web search and image generation run at the model provider, so they depend on the model. Through
OpenRouter only web search is available. A direct OpenAI model (`openai:`) has both. A custom
endpoint has neither. The form turns off a tool the chosen model cannot run, and the backend
rejects it. MCP servers work with any model.

For an agent that has to stay, its author picks **Export** in the agent's menu and gives the YAML
to an operator. The export comes in two forms, one for the chart's `config.inline` and one for a
plain `config.yml`. Both escape `{{` and `{%` in the agent's text for the passes that file goes
through, so paste the YAML as it is. The exported agent drops the `custom-` prefix from its id and
sets `authored: false`, which stops the UI from offering to delete it.

#### Secrets

Keys and tokens are never typed into the form. A model provider's key comes from the variable
pydantic-ai reads for it, such as `OPENROUTER_API_KEY`. A key for a custom endpoint or a token
for an MCP server is referred to by name, and the backend reads it from an environment variable
with the prefix `NEBARI_CHAT_SECRET_`. An author who enters `VLLM` gets the value of
`NEBARI_CHAT_SECRET_VLLM`. The prefix keeps the form from reaching any other variable.

```yaml
ravnar:
  extraEnv:
    NEBARI_CHAT_SECRET_VLLM:
      valueFrom:
        secretKeyRef:
          name: chat-agent-secrets
          key: vllm
```

An author can send a named secret to any URL they enter, so set only the ones you would hand to
every author.

## Authentication

`security.authenticator` is what turns a Keycloak token into a Ravnar user. The pack ships one:

```yaml
security:
  authenticator:
    cls_or_fn: ravnar_nebari_chat.keycloak_authenticator
    params:
      keycloak_url: https://keycloak.example.com
      realm: nebari
```

It builds a `BearerTokenAuthenticator` over an OIDC validator for
`{keycloak_url}/realms/{realm}`. Every validated caller can chat. Only members of the groups in
`agent_author_groups` can add and delete agents, and nobody can while it is empty. The Helm
chart renders this block from `keycloak.url`, `keycloak.realm`, `keycloak.agentAuthorGroups`, and
`keycloak.groupsClaim`, so you normally never write it by hand. To run another permission model,
supply your own authenticator callable the same way. See [Architecture & auth](/architecture/#authentication).
