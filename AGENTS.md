# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Overview

Nebari Chat Pack is a drop-in chat application for [Nebari](https://www.nebari.dev/). It is a **monorepo with three deployable parts**:

- `frontend/` — React + Vite chat UI, authenticates via Keycloak. Image: `quay.io/nebari/nebari-chat-frontend`.
- `backend/` — A thin extension of [Ravnar](https://github.com/nebari-dev/ravnar) (an agent server that speaks the [AG-UI](https://docs.ag-ui.com/introduction) protocol plus thread-history endpoints). Image: `quay.io/nebari/nebari-chat-backend`.
- `helm/nebari-chat/` — Umbrella Helm chart that deploys the frontend and pulls in the upstream `ravnar` chart for the backend, wiring both into Nebari's Keycloak for SSO. Also depends on the `nebari-app` library chart, which supplies the `NebariApp` CR template.

The frontend is just an AG-UI client; the backend is just Ravnar with a Keycloak authenticator and a set of agents declared in `config.yml`. Most "add a feature" work lands in one of those two seams.

## Frontend (`frontend/`)

React 19 + TypeScript + Vite, TanStack Router (file-based) + TanStack Query, the [Nebari design system](https://github.com/nebari-dev/nebari-design) (a shadcn registry built on Base UI) + Tailwind v4, Biome for lint/format.

### Commands (run from `frontend/`)

```sh
npm run dev          # Vite dev server (proxies /api → VITE_API_URL)
npm run build        # tsc -b && vite build → ./dist
npm run preview      # serve the production build
npm run check        # biome check (lint + format, no writes)
npm run check:fix    # biome check --write
npm run ci           # biome ci — what CI runs alongside the build
```

There is no test runner configured. CI (`.github/workflows/ci.yml`) runs `npm run build` then `npm run ci`.

### Layered architecture

Data flows through clearly separated layers — keep new code in the matching layer:

- `src/api/` — raw `fetch` wrappers returning typed results. Defines core types like `Thread`, `AgentConfig`. SSE streaming for chat runs is parsed by `src/lib/sse.ts` (`SSEParserStream`, a spec-compliant `TransformStream`).
- `src/queries/` — TanStack Query mutation/query factories built on top of `api/`.
- `src/context/` — React contexts (`AppConfigContext` for available agents, `ChatConfigContext` for the current thread/agent/detail) plus `permissions`. Consumed via hooks like `useAgents()`, `useChatConfig()` that throw if used outside their provider.
- `src/routes/` — TanStack Router routes. `_authenticated.tsx` is the auth-guarded layout; routes under `_authenticated/` require login.
- Feature folders: `src/chat/`, `src/home/`, `src/sidebar/`, `src/history/`, `src/directory/` (the Agents page), `src/authoring/` (the agent editor at `/agents/edit`), `src/header/` hold the UI for each area. `src/agents/` holds what they share about agents: names, icons, search, browser-saved pins, and the logic for agents users write (`authoring.ts`, unit tested).
- Users add agents through ravnar's dynamic agents endpoint, which keeps them in memory, shows them to every user, and never returns how they were built. So the source of each one is saved in the browser (`src/store/authored.ts`) for editing, and `useRestoreAgents` registers them again after a backend restart. `src/agents/export.ts` writes one as YAML for the backend config, escaped for the three template passes ravnar gives a config file (`CONFIG_FILE_PASSES`, checked by a backend test).
- `src/store/` — Jotai atoms for client-only state: pins and tool toggles, plus session-only state the backend does not store, such as run outcomes and step times (`runs.ts`).
- The chat renders turns, not messages. `src/chat/turns.ts` groups a question with its steps (tool calls and reasoning) and answer, and derives their status. Keep that logic there, where it is unit tested.
- The backend cannot search or filter threads. The history page and header search load every thread (`allThreadsQuery`) and do it in the browser, through `src/history/rows.ts`.
- New chats start on the home route (`/`), which holds the composer and agent picker. `/chat` only shows an existing thread and redirects home without one.

**Generated files — never hand-edit:** `src/routeTree.gen.ts` (TanStack Router plugin) and `src/components/ui/*` (Nebari/shadcn registry). Biome is configured to ignore all of these.

### Conventions

- Path alias `@/` → `src/`. Use `@/module/thing` only to reach **outside** the current file's directory subtree; use relative paths (`./header`, `./hooks`) for same-directory or child imports. Never use parent-relative imports (`../`, `../../`) — the repo has none.
- Single quotes, space indent (enforced by Biome). `organizeImports` is on, so Biome groups imports (external / `@/` / relative) — leave its layout alone.
- `noNonNullAssertion` is off — `!` is permitted where the invariant is local and obvious (e.g. `document.getElementById('root')!`).
- Files prefixed with the OpenTeams copyright banner (see any existing file).
- Feature-folder files use lowercase single-word names (`assistantmessage.tsx`, `pagenav.tsx`); barrels (`index.ts`) exist per layer (`api/`, `queries/`, `context/`, `auth/`), not per component. Match the local folder's pattern rather than renaming.
- **Tailwind v4** via `@tailwindcss/vite` — there is no `tailwind.config.*`; configuration lives in `src/main.css`.
- **Nebari design system** components in `src/components/ui/` are vendored from the `@nebari` shadcn registry (registered in `components.json`) — add or update them with `npx shadcn add @nebari/<name>` and don't hand-edit them (Biome ignores `src/components/ui/*`). They are built on **Base UI**, not Radix: compose with the `render` prop (`<Button render={<Link … />}>`), not `asChild`, and customize at the call site via `className`. For anything the registry lacks, fall back to upstream shadcn (`components.json` uses the Base UI `base-vega` style; currently `separator`, `toggle`, `toggle-group` and `input-group`) or an app-owned component outside `ui/` (e.g. `src/components/avatar.tsx`). `src/hooks/use-theme-preference.ts` and `src/hooks/theme-provider.tsx` are registry-owned too.
- **Theme:** the top of `src/main.css` is written by `npx shadcn add @nebari/theme` — don't edit it (Biome formatting is off for that file so re-applying the theme stays a no-op). App-owned styles live in the section below it. Style with the Nebari semantic tokens (`bg-primary`, `text-muted-foreground`, `border-border`, …), never raw colors or app-invented brand tokens: operators rebrand by overriding those same tokens through `branding.theme` in `/config.json`, allow-listed by `THEME_TOKENS` in `src/config/index.ts`.
- **Zod** schemas describe payloads coming from the AG-UI/Ravnar backend; parse at the API boundary (`src/api/`) rather than re-validating downstream.
- Components do one thing and stay small. Prefer hooks/queries for server data over prop-drilling, give each component its own file, hoist event handlers and non-trivial JSX (ternaries, `.map()`s) to named `const`s in the component body, and comment the *why* behind non-obvious choices.
- Auth: `keycloak-js`, configured at **runtime** from `public/keycloak-config.json` (not build-time). Set `VITE_AUTH_ENABLED=false` in `.env` to bypass auth locally. Copy `.env.example` → `.env` and set `VITE_API_URL` to your Ravnar backend.

## Backend (`backend/`)

Python ≥3.11, managed with **uv**. The package `ravnar_nebari_chat` (under `src/`) extends Ravnar; it is not a standalone server. Ravnar provides the CLI (`ravnar serve`) and the AG-UI/thread-history endpoints.

### Commands (run from `backend/`)

```sh
uv sync                  # install deps + dev groups
uv run ravnar serve      # run the agent server (reads config.yml)
uv run ravnar health     # health check
uv run ruff check        # lint
uv run ruff format       # format
uv run mypy src          # type check
uv run pytest            # tests
uv run pre-commit run --all-files
```

`uv-dynamic-versioning` derives the package version from git tags; `_version.py` is generated at build time.

### How agents and auth wire together

- **`config.yml`** is the heart of the backend. It declares agents under `agents.static.*`, each pointing at a `cls_or_fn` (a Ravnar/pydantic-ai constructor or a factory in this package) with nested `params`. `agents.dynamic.enabled` allows user-defined agents at runtime. Models are wired through OpenRouter using a `{{ OPENROUTER_API_KEY }}` template placeholder resolved from the environment.
- **`src/ravnar_nebari_chat/_authenticators.py`** — `keycloak_authenticator()` builds a Ravnar `BearerTokenAuthenticator` backed by an OIDC validator pointed at a Keycloak realm. Every user gets the permissions to chat. `agents:write` and `agents:delete` go only to members of `agent_author_groups` (Helm: `keycloak.agentAuthorGroups`), read from the token's `groups` claim.
- **`src/ravnar_nebari_chat/_chat_agent.py`** — `ChatAgent` is the agent class every chat agent uses. Web search and image generation run at the model provider, so a run has no tool call for them. `ChatAgent` lists them as tools (`PROVIDER_TOOLS`), sends the pages a search cited as an `application/json+sources` activity (rendered by `frontend/src/chat/sourcelist.tsx`), and tells the model on later turns which answers used a search (`recall_sources`).
- **`src/ravnar_nebari_chat/_authoring.py`** — `make_authored_agent()` builds a `ChatAgent` from the plain values of the UI's agent form (`AgentSpec`). The UI registers it by dotted path through ravnar's dynamic agents endpoint. A new form field needs a field in `AgentSpec` and in `AgentDraftSchema` (`frontend/src/agents/authoring.ts`). The form never takes a key or token: it names a secret, and the factory reads it from a `NEBARI_CHAT_SECRET_*` environment variable.
- **`src/ravnar_nebari_chat/demo_agents/`** — example agent factories (e.g. `make_austin_permits_agent`) referenced by `config.yml`. They attach a system prompt plus tools from `demo_agents/_tools/` (`add_database_tools`, `add_visualization_tools`).

To add an agent: write a factory under `demo_agents/` (or your own module), then reference it by dotted path in `config.yml` under `agents.static`. In a deployment, agents can also be mounted as plugins under `RAVNARPATH`.

### Docker

The backend image (`backend/Dockerfile`) is a multi-stage uv build running as user `nebari`, with `RAVNARPATH=/var/ravnar/plugins` and a baked-in `config-docker.yml` at `/etc/ravnar/config.yml`. Entrypoint is `ravnar serve`.

## Helm (`helm/nebari-chat/`)

Umbrella chart with two dependencies, both from `oci://quay.io/nebari/charts`, both pinned to exact versions in `Chart.yaml` and bumped by hand (Dependabot does not cover the `helm` ecosystem in this repo):

- `ravnar` is an **application** subchart. It renders the backend Deployment and Service, the bundled PostgreSQL StatefulSet, Service, and Secret, and the storage PVC. Its values live under `ravnar.*` (note that `backend.nebariapp.*` is *not* ravnar's values surface: it is parent-owned and feeds the `NebariApp` CR). Its own ConfigMap and Ingress templates stay suppressed by this chart's values (`ravnar.config.existingConfigMap.name`, `ravnar.ingress.enabled: false`).
- `nebari-app` is a **library** chart. It renders no resources of its own and ships no values; it contributes the `nebari-app.nebariApp` template that `templates/nebariapp.yaml` wraps to emit each `NebariApp` CR. Treat a version bump as a change to the values surface, not just to the rendered output: it can change how `*.nebariapp` values are interpreted. The `0.1.0` to `0.1.1` bump on this branch is the example, moving `spec.service` from parent-side `mergeOverwrite` to templated strings in `values.yaml`.

`templates/nebariapp.yaml` also emits the release Namespace carrying `nebari.dev/managed: "true"`, which is what makes the operator reconcile these resources at all. The library chart deliberately does not template that label, so it has to live here.

Top-level values bridge both services: `keycloak.url`/`keycloak.realm`, `frontend.nebariapp.hostname`, `backend.nebariapp.hostname`, `frontend.enabled`, and `config.inline` (Ravnar config merged into the backend's `config.yml`). `Chart.yaml` `version`/`appVersion` are placeholders set by CI at release time. See `values.yaml` and `values.schema.json`.

## Release process

Images and chart are released by pushing git tags (handled by `.github/workflows/docker.yml` and `helm.yml`):

- `v$SEMVER` (e.g. `v1.2.3`) → builds & publishes frontend + backend images.
- `chart/v$SEMVER` (e.g. `chart/v1.2.3`) → publishes the Helm chart.

**Do not push app and chart tags at the same time** — each triggers an independent release, and if the chart tag arrives first it may reference the previous app version. `tag-cleanup.yml` prunes PR/branch image tags on merge.
