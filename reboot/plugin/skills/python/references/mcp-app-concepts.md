---
title: MCP App Concepts — the User Front Door, Tools, UI(), Sign-in, Example Prompts
impact: CRITICAL
impactDescription: What makes a Reboot app an MCP App, all of it declared in the API file and the servicers. Getting the front door, the tool surface or a UI's placement wrong means reworking the API and every file generated from it.
tags: mcp, user, front-door, tool, ui, oauth, authorizer, example-prompts
---

# MCP App Concepts

## `User` and Application Types

Every MCP App has a `User` type and one or more application types:

- **`User`** is the AI's entry point for **creating and locating**
  application-type instances. It is not a container for all of the
  app's state:
  - `User` holds the user's identity (for example, a display name)
    and the **IDs of the state it owns**.
  - Each kind of per-user state (a sign-in session, persona
    settings, a transient cache) lives on its own `Type`, and `User`
    keeps its ID.
  - Typical `User` methods are `Transaction`s that create
    application-type instances, and `Reader`s that return the IDs of
    existing ones.
  - Those IDs are stored on `User` directly, or in an index whose ID
    is stored on `User`.
  - `User`-scoped UIs (a dashboard spanning the whole user, a global
    browser) also live on `User`.
- **Application types** (e.g. `Counter`, `Person`, `Task`) hold
  most of the actual entity state. They typically need a `create`
  Writer with `factory=True` for construction. **Once an entity exists,
  anything specific to that entity — Readers, Writers, UIs —
  lives on that entity's `Type`**, never on `User`. The entity's
  ID is then implicit in every call: the AI passes the entity
  ID to the tool, and the generated `use<Type>()` React hook
  auto-resolves the same ID with no arguments.

The most common scaffolding mistake is putting a per-entity UI
(e.g. `show_person`) on `User` with the entity ID stuffed into a
`request=<Model>` field. Don't — see "UI Placement" in
[`python/references/api-method-types.md`](api-method-types.md).

A second, equally common mistake is letting `User`'s state accrete
unrelated concerns — auth/session fields alongside persona config
alongside a background engine's configuration alongside a UI cache.
This is an anti-pattern because writers on
the same state type serialize, makes a login step contend with a persona
edit and a background workflow's state writes. Split each concern
into its own `Type` and have `User` reference it by ID. The signals
that warn you are accreting concerns, and the split pattern, are in
`python/references/state-actor-decomposition.md`.

Full pydantic shape in
[`python/references/api-method-types.md`](api-method-types.md);
the `UserServicer` + `<X>.create(context)` pattern in
[`python/references/servicer-patterns.md`](servicer-patterns.md).

## Tool Exposure Control

Every method must explicitly declare its MCP exposure:

- **`mcp=Tool()`** — expose the method as an AI-callable tool.
  Required on every method (including `User` methods) the AI should
  be able to call.
- **`mcp=None`** — hide the method from the AI. Use for human-only
  actions or to reduce context bloat.
- **`Tool(name="...", title="...")`** — override the default tool
  name or add a human-readable title.

## Method Types

The `Reader` / `Writer` / `Transaction` / `Workflow` markers come from
`reboot.api` and behave exactly as [`python/references/api-methods.md`](api-methods.md)
describes (each fixes the Servicer's context type). The MCP App
adds one more:

- **`UI()`** — opens a React UI inside the MCP host. Takes
  `request=` (config type or `None`), `path=` (the UI's URL path
  under `/__/frontend/mcp/`, like `"clicker"` or `"shop/cart"`; its
  source is `frontend/mcp/<path>/`, its build
  `frontend/dist/mcp/<path>/index.html`), `title=`, `description=`.
  **No servicer implementation needed** — the React app _is_ the
  implementation.
  When `request=` is a `Model`, its fields become props on the React
  component.

`factory=True` on an application type's `create` Writer is the
MCP App spelling of a constructor (see `python`'s
`servicer-constructor.md` for the underlying mechanic).

## Auth: `oauth=` Provider Selection and Real Authorizers from Day One

MCP Apps wire identity via `Application(oauth=...)`: what you pass
there stands primarily for **identity** — it determines who
`context.auth.user_id` says the caller is, and in an MCP App that
principal is the user. There's no middle ground: either every user
signs in through this OAuth flow, or the app has no per-user auth at
all. The slot takes an `OAuth`, whose `provider` is an
`OAuthProviderSelector`. The typical shape is
`oauth=OAuth(provider=OAuthProviderByEnvironment(dev=Development(), prod=Google(...)))`.
Under `rbt dev` you get `Development()`: a real provider, with no
external IdP, that shows a fake account picker and gives every caller
a verified, stable `dev-{hash}` `context.auth.user_id`. Every other
environment (`rbt serve`, Reboot Cloud, or anything unrecognized) gets
the real provider. Both `dev=` and `prod=` are required. Either may
be `None`, and when the running environment's provider is `None` the
app **fails to start** with a clear message, so you can't ship
without sensible auth.
Servicer-side code doesn't change between providers. (In unit tests,
omit `oauth=` entirely — the test harness supplies a test OAuth
provider.)

> **Choose your production provider deliberately.** See
> [`python/references/auth-oauth-providers.md`](auth-oauth-providers.md).
> Each provider issues user IDs in its own namespace, so switching
> providers after launch strands every user-keyed piece of state.
> `Development` is dev-only — replace it before shipping — and don't
> launch on a throwaway like `Anonymous` planning to "upgrade later";
> do it **before** real users have state. `Google` / `GitHub` give you
> a user id and nothing more; if the app needs **user management**
> (profiles, password resets, MFA, blocking users), use `Auth0`. If no
> shipped provider fits (self-hosted Keycloak, internal SSO), write
> your own — see
> [`python/references/auth-custom-oauth-provider.md`](auth-custom-oauth-provider.md).

Consequences for authorizers:

- **Write `authorizer()` on every Servicer from day one.** Don't
  defer it "until prod." Identity is wired the same in dev and prod,
  so production-shaped rules (`allow_if(all=[state_id_is_user_id])`,
  `allow_if(all=[has_verified_token])`, etc.) work immediately.
- **Don't use `allow()` as a default.** It declares "this endpoint
  is public on the internet, no identity required" — not what you
  want for app-state methods.
- **`User`-type Servicers don't need a custom `authorizer()`.** The
  framework's default rule (`state_id_is_user_id` + `is_app_internal`)
  is production-worthy already.
- **Application-type Servicers (`Counter`, `TodoList`, …)** typically
  use `allow_if(all=[state_id_is_user_id])` when the state belongs to
  one user, or compose other predicates (`has_verified_token`,
  custom) when state is shared.

Backend mechanics — predicate composition, custom predicates, the
function-vs-instance footgun — live in `python/references/auth-*.md`
and `python/references/servicer-authorizer.md`. What's specific to an
MCP App: it uses `oauth=`, and it has real authorizer rules from day one.

**Acting on the user's behalf at the provider.** Beyond identity,
`Google` / `GitHub` / `Auth0` can request extra OAuth `scopes=[...]` and
capture the provider's tokens (`store_tokens=True`) so the app can call
that provider's API as the signed-in user (their calendar, repos, etc.).
Reboot stores the **provider's own** tokens only — with `Auth0` that's
an Auth0 token, not the upstream Google token a brokered sign-in went
through. The tokens are stored encrypted and read back with
`OAuthTokenManager.ref(GOOGLE).fetch(context, user_id=context.state_id)`,
and the outbound call goes **inside a `Workflow`**. The MCP App
`store_tokens=True` shortcut is in
[`python/references/auth-store-tokens.md`](auth-store-tokens.md);
the full read-path and in-`Workflow` call recipe (shared with web apps)
is in
[`python/references/auth-external-api-calls.md`](auth-external-api-calls.md).

**Files the UI fetches from the backend.** A plain HTTP route — an
image or video the UI shows, a download — serves every request
unless registered with `require_oauth_token=True`, which serves only
a request carrying the client's bearer. A plain `<img src>` cannot
carry one, so the UI obtains a short-lived signed URL with the bearer
and gives that to `src`. Backend and page side in
[`python/references/auth-http-routes.md`](auth-http-routes.md).

## Declarative, Not Decorator

All MCP interface is defined in the API file. `main.py` is minimal. No
`@mcp.tool()` decorators.

## State Is Durable

State survives restarts. `dev run --application-name=<name>` in
`.rbtrc` (see [`python/references/lifecycle-mcp-app-project-files.md`](lifecycle-mcp-app-project-files.md))
is what makes that work.

## Example Prompts (Root-Page Wizard)

Every MCP App ships **example prompts** — short, named chat
scenarios the root-page wizard shows users so they can try the app
the moment it boots, without having to invent a first message. They
are not optional polish: a fresh user landing on the wizard with no
suggested prompts has nothing to click, so always author a set.

An example prompt is an `ExamplePrompt(title=..., prompts=[...])`
(imported from `reboot.application`). The `title` is a short label
(and the identity key — same title replaces an existing entry); the
`prompts` are an **ordered sequence** of chat messages the user sends
one per turn, walking a real end-to-end flow through the app's MCP
tools (create something → act on it → view the result), not one
isolated message. Write ~3 examples that together cover the app's
main user stories, phrased the way a real user would talk to the
MCP host.

**Make the prompts show the UI, not just call tools.** The embedded
React UIs (the `UI()` methods) are the whole reason this is an MCP
**App** and not a plain MCP server. A flow that only calls tools and
never renders a UI doesn't show that, so every example should end on
(or pass through) a turn that triggers a `UI()` method — phrase that
turn as a natural "show me / open / view ..." request so the AI picks
the UI tool. In the counter example, the "…and show me the counter" /
"show me the wins counter" turns are exactly this: they resolve to the
`Counter` UI and render the live component, not just a text reply.
When you write the set, look at the method map from the design: for
each `UI()` method, make sure at least one example drives the user to
it.

They live in `backend/src/example_prompts.py` and are passed to
`Application(example_prompts=...)` in `main.py`. Full file shapes and
a worked set are in
[`python/references/lifecycle-mcp-app-project-files.md`](lifecycle-mcp-app-project-files.md); the
`mcp-app-counter` example is the canonical reference.

## Designing an MCP App

An MCP App's design includes, besides its application types and
method map:

- The `User` type and its methods (the MCP front door
  for creating new application-type instances and locating
  existing ones).
- Tool surface: what the AI will see as callable tools.
- Example prompts: the ~3 named chat scenarios the
  root-page wizard will offer, each a sequence of messages
  exercising a main user story — and most of them ending on a
  turn that renders a `UI()` component, not just a tool call (see
  "Example Prompts" above).
- Which methods get `UI()`.

And the
[State Model Assessment](../../build/references/designing-the-model.md#state-model-assessment)
adds, for an MCP App:

- **The `User` type.** An MCP App always has one: it is the front
  door.
- **Tool surface**: Which operations need explicit tool
  exposure (`mcp=Tool()`)? Default Servicer methods to `mcp=Tool()`
  if the AI should call them, `mcp=None` otherwise.
- **UI placement** — for each UI in the app: **is the AI
  passing in an entity ID for this UI to operate on, or is the UI
  about the user as a whole?** Per-entity UIs (`show_person`,
  `edit_task`, `view_document`) go on the entity's own `Type`
  with `request=None` — the AI's tool-call target becomes the
  actor ID automatically, and the generated `use<Type>()` hook
  resolves it with no arguments. User-scoped UIs (a dashboard,
  a global browser) go on `User`. Putting a per-entity UI on
  `User` with the entity ID inside a `request=<Model>` field is
  an antipattern; see "UI Placement" in
  [`python/references/api-method-types.md`](api-method-types.md).
