---
title: Build Steps
impact: CRITICAL
impactDescription: The order the files are written in, and the reference each step needs. Skipping a reference skips the rules written only there.
tags: build, project-files, api, servicers, frontend, scenarios, update
---

# Build Steps

The files a Reboot application is made of, the order to write them in,
and the reference each step needs. The [`build` skill](../SKILL.md)
and the [`prototype` skill](../../prototype/SKILL.md) both follow it.

## What Each Front End Adds

Every app goes through the same steps below. An MCP App and a web
app each add their own work at some of those steps, and that guidance
lives in the `python` skill or the `frontend` skill. The table lists,
for each step, which section to read for each front end. An app with
both front ends reads both columns.

| Step                                                                      | MCP App                                                                                                                             | Web app                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design                                                                    | [Designing an MCP App](../../python/references/mcp-app-concepts.md#designing-an-mcp-app) in `python/references/mcp-app-concepts.md` | [Designing a web app](../../frontend/SKILL.md#designing-a-web-app) in the `frontend` skill, and [Who Signs In](../../python/references/auth-web-apps.md#who-signs-in) in `python/references/auth-web-apps.md` |
| Project files, API, servicers, `main.py`, authorizers, scenarios, updates | [Building an MCP App](../../python/SKILL.md#building-an-mcp-app) in the `python` skill                                              | [Building a web app](../../python/SKILL.md#building-a-web-app) in the `python` skill                                                                                                                          |
| Frontend scaffold and build, browser scenarios, updates                   | [Building MCP App UIs](../../frontend/SKILL.md#building-mcp-app-uis) in the `frontend` skill                                        | [Building a web app](../../frontend/SKILL.md#building-a-web-app) in the `frontend` skill                                                                                                                      |
| Both front ends in one `frontend/`                                        | [Building both](../../frontend/SKILL.md#building-both) in the `frontend` skill                                                      |                                                                                                                                                                                                               |

## Which References to Read, and When

**Read each reference at the step that needs it** — not all of them
up front — and read each one **once**. The
groups below are in build order, and each reference appears in
exactly one of them — the step that needs it. Each front end adds
references of its own at some steps; [What Each Front End Adds](#what-each-front-end-adds)
above says where they are listed.

**Before writing the project files** (`.python-version`, `pyproject.toml`,
`.rbtrc`, `.mypy.ini`, `main.py`):

- `python/references/lifecycle-{project-setup,rbtrc,application-entry,initialize-hook}.md` — the canonical layout, the CLI flags, the
  `Application(...)` constructor, the `initialize` hook.

**Before writing the API definition:**

- `python/references/patterns-common-gotchas.md` — recurring trips
  (`self.ref().state_id`, kwargs convention, a `ref()` belongs to
  one context, the auto-constructed `User` type, `--name` vs.
  `--application-name`).
- `python/references/api-pydantic.md` — pydantic API rules (every
  Field needs a zero-value default; non-Optional `Model`-typed
  fields can't take defaults).
- `python/references/api-methods.md` — factory → context type
  mapping (Reader/Writer/Transaction/Workflow).
- `python/references/api-errors.md` — typed errors, when the API
  declares any.
- `python/references/state-collections.md` — **always read when the
  app has any "list of X" concept.** Decides whether each X should
  be its own state `Type` (most of the time, yes) and picks between
  in-state `list[Sub]`, in-state `list[str]` of foreign IDs, or an
  `OrderedMap` of foreign IDs. The trap is defaulting to
  `list[Person]`/`list[Post]`/`list[Task]` on `User` for entity
  collections — see Step 1 of that reference. A second trap: a
  collection **synced or scraped from an external system** (a
  repo's issues, a mailbox, an RSS feed) is unbounded by
  definition — model it as an `OrderedMap`; a size cap never makes
  it bounded.
- `python/references/state-nested-models.md` — the same rule from
  the nested-`Model` angle.
- `python/references/state-actor-decomposition.md` — the orthogonal
  decomposition: when one state `Type` has accreted multiple
  unrelated concerns (auth/session, persona, background-engine,
  transient cache), split each into its own `Type`. Critical for the
  `User` front door, which otherwise turns into a God actor and
  serializes unrelated writers.

**Before writing the servicer:**

- `python/references/servicer-{reader,writer,transaction,constructor}.md` — one per context type you actually declared.
- `python/references/rpc-refs.md` — `self.ref().state_id` (never
  `self.state_id`); `self.ref().schedule(...)`.
- `python/references/rpc-calls.md` — kwargs, not Request wrappers.
- `python/references/rpc-constructor-calls.md` —
  `Service.create(context, id)` semantics.
- `python/references/servicer-workflow.md` — only when you declared
  a `Workflow`, and then top to bottom: the `@classmethod` /
  `WorkflowContext` declaration shape, the call-classification
  decision tree (Reboot scopes vs. `at_least_once` vs.
  `at_most_once`), `context.loop`, inline state writes,
  `until` / `until_changes`, and workflow exit semantics.

**Before writing the authorizers** (avoid defaulting to `allow()`; sign-in
is in [`mcp-app-concepts.md`](../../python/references/mcp-app-concepts.md#auth-oauth-provider-selection-and-real-authorizers-from-day-one)
for an MCP App and [`auth-web-apps.md`](../../python/references/auth-web-apps.md)
for a web app):

- `python/references/servicer-authorizer.md` — **start here**.
  Explains `oauth=` (the default, with rules from day one) vs.
  `token_verifier=` (for identity providers the built-in ones don't
  cover, where rules may wait until the verifier is wired).
- `python/references/auth-allow-if.md`,
  `python/references/auth-built-in-predicates.md`,
  `python/references/auth-custom-predicates.md` — the predicate
  machinery. Both front ends sign users in with `oauth=`, even in dev
  (the `Development()` provider), so `context.auth.user_id` is set
  from the first run and `allow_if` rules work from the start; there
  is no reason for a placeholder `allow()`.
- `python/references/auth-allow-deny.md` — narrow uses of
  unconditional rules; specifically, when **not** to reach for
  `allow()`.
- [`python/references/auth-oauth-providers.md`](../../python/references/auth-oauth-providers.md)
  — when you pick a real provider: choosing your
  `Application(oauth=...)` provider via
  `OAuthProviderByEnvironment(dev=..., prod=...)` (the recommended
  `dev=Development(), prod=Google(...)` shape; a selected `None` arm
  fails startup), the `Google` / `GitHub` / `Auth0` / `Development` /
  `Anonymous` providers and where credentials come from (incl. the
  `/__/oauth/callback` URL), and the user-ID-namespace gotcha that
  makes switching providers after launch infeasible — choose
  deliberately **before** real users have state.
- [`python/references/auth-custom-oauth-provider.md`](../../python/references/auth-custom-oauth-provider.md)
  — **writing your own OAuth provider** when none of the shipped
  ones fits (self-hosted Keycloak, internal SSO, an IdP Auth0 can't
  broker): subclass `RegisteredOAuthProvider`, implement
  `authorization_url` + `exchange_code` → `ExchangeResult` (the user
  id must be **stable** — it becomes `context.auth.user_id`), the
  `validate()` / `mount_routes()` hooks, and `token_service_id` +
  `OAuthTokens` for `store_tokens=True` support.

**Before writing the frontend:** the [`frontend` skill](../../frontend/SKILL.md).
Its [Which page to read](../../frontend/SKILL.md#which-page-to-read)
section names the reference every app reads, the generated client,
and then the references a web app or MCP App UIs add.

**Before writing the tests:** `python/references/testing-project-setup.md`
and `python/references/testing-features.md` (the built-in steps'
spelling; always), plus `python/references/patterns-idempotency.md`
— it explains `IdempotencyUncertainError`, which is otherwise the
one runtime error whose cause is not in any reference you have
read. `python/references/testing-harness.md` and
`testing-external-context.md` are for custom steps;
`testing-failure-recovery.md` is the one to read whenever the app
has a spawned task, a `Workflow`, or `schedule()`d work: it covers
restarting the app under test and asserting that work survived.
When to write a feature and its scenarios, and when the user reviews
them, is in the skill you are following.

**Before running the app:** the [`run` skill](../../run/SKILL.md).

If you find yourself grepping the framework's installed source or a
generated file to answer a question, the next section is for you —
do not explore it in the main conversation.

## Never Read Generated or Installed Source in the Main Thread

`*_rbt.py`, `*_rbt_react.ts`, `site-packages/`, `node_modules/`,
and codegen templates run to tens of thousands of lines.

The generated surfaces you actually need are written out in these
references — the React client in
`frontend/references/react-generated-client.md`, the backend shapes in
`python/references/`. Use them.

If something genuinely isn't covered, bound the output hard: a
targeted `grep -n … | head -40`, or `sed -n '<start>,<end>p'` over
a known range. Never a whole generated file, never an unbounded
recursive grep.

## Project Structure

The layout is the one every Reboot app has, `frontend/` included
(`python/references/lifecycle-project-setup.md`). What each front end
puts under `frontend/` is in its section of the
[`frontend` skill](../../frontend/SKILL.md).

```
<project>/
├── .python-version
├── .rbtrc                   # Line-based config (NOT YAML!)
├── .mypy.ini                # Type-check config (python skill)
├── pyproject.toml           # Python deps (uv)
├── api/
│   └── <pkg>/v1/
│       └── <name>.py        # API definition (pydantic)
├── pytest.ini               # testpaths: tests; pythonpath: backend/src backend/api api
├── backend/
│   └── src/
│       ├── main.py          # Application entrypoint
│       └── servicers/
│           └── <name>.py    # Servicer implementation
├── tests/
│   ├── <capability>.feature  # One feature per capability
│   └── <name>_test.py       # `application` fixture + `scenarios(...)`
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vite.config.ts       # The stock Vite file plus `reboot({...})`
    └── api/                 # Generated TypeScript client
                             # (output of `rbt generate --react=`)
```

## Step-by-Step Build Flow

**All commands run from the application directory.** The `build`
skill has written some of these files in its earlier phases: skip a
step whose work is done. At each step,
also do what your front end adds to it: the table in
[What Each Front End Adds](#what-each-front-end-adds) names the step each addition belongs to.

1. Create `.python-version`, `pyproject.toml`, `.rbtrc`, and
   `.mypy.ini` — same shape as in
   `python/references/lifecycle-{project-setup,rbtrc}.md`; the
   `.mypy.ini` template lives in
   `python/references/lifecycle-project-setup.md`. Then give the
   project its `AGENTS.md` and `CLAUDE.md` with the
   [`agents-md` skill](../../agents-md/SKILL.md), naming the API and
   servicer files the design settled on.
2. `uv sync`.
3. Start the developer dashboard — load the
   [`dashboard` skill](../../dashboard/SKILL.md) and follow it — so
   the user can watch the API take shape while you write it. If it
   fails to come up, say so in one sentence and keep building; do
   not stop to debug it.
4. Write the API definition (`api/<pkg>/v1/<name>.py`). Pydantic
   rules live in `python/references/api-pydantic.md`; method
   marker → context-type rules in
   `python/references/api-methods.md`.
5. `uv run rbt generate`. Don't read what it wrote: the signature
   your servicer must match is in `python/references/api-methods.md`
   ("The Servicer Signature Each Declaration Obliges").
6. Write the servicer (`backend/src/servicers/<name>.py`) and its
   `authorizer()` — context-type patterns in
   `python/references/servicer-*.md`.
7. Write `main.py` — `python/references/lifecycle-application-entry.md`.
   If the user wants sample data, also write `backend/src/seed.py` now, as
   [`python/references/lifecycle-sample-data.md`](../../python/references/lifecycle-sample-data.md)
   says.
8. Scaffold the frontend at `frontend/`, as the
   [`frontend` skill](../../frontend/SKILL.md) says for your front end.
9. `cd frontend && npm install`.
10. Build the frontend from the references the
    [`frontend` skill](../../frontend/SKILL.md) lists for your front end.
    Write the calls from those references
    and do **not** open `frontend/api/**/*_rbt_react.ts` to check
    them: it is tens of thousands of lines.
11. `cd frontend && npm run build` (sanity check the bundle).
12. **Run the scenarios of every feature before handing the app
    off.** The `build` skill wrote them in its scenarios phase; the
    `prototype` skill writes them now, in each feature file. Every
    action the user should be able to _do_ is a scenario in
    the built-in steps of `python/references/testing-features.md`.
    Everything a person does or sees in the web app has a scenario
    that does it in the browser and asserts on what the page shows,
    as `frontend/references/testing-web-app.md` has it: running it
    records a video and a screenshot of each assertion.
    Every step names who calls; a user who must be signed in is
    declared with `"alice" is an authenticated user`, which is how
    the real authorizers get exercised: register the **real**
    servicers and never subclass one to weaken its `authorizer()`.
    Let factories make ids up. A scenario that cannot pass yet is
    tagged `@blocked` with its reason; under the `build` skill, ask
    the user before tagging one. Leave `@wip` where work continues.
    When a scenario fails for a reason that looks like it is inside the
    framework, check `python/references/patterns-idempotency.md` and
    `patterns-common-gotchas.md` before reading `site-packages`.
    Run `uv run pytest` and fix anything that fails; a web app's
    runs take no browser pacing until the last, paced one
    (`frontend/references/testing-web-app.md`, "Running").
    Then type-check: run `uv run mypy backend/ tests/` from the project
    root and fix every error (config and rationale in
    `python/references/lifecycle-project-setup.md`). Do not
    proceed to the next step until every scenario passes (or is
    `@blocked` with a reason) and mypy is green — together they
    are what catches contract bugs before the user sees them. Point
    the user at the dashboard's Features page to review the features.
13. Run the app — load the [`run` skill](../../run/SKILL.md) and
    follow it. It is the single canonical "start the app"
    procedure: it detects the app type, makes sure dependencies
    and secrets are in place, starts the backend and frontend,
    waits for them to come up, and hands the user the URLs.
    Required final hand-over: if you started the developer
    dashboard, include the `cloudflared` command and the Claude and
    ChatGPT connector instructions in your final response. This
    applies even when the user asked only for a standalone web app and
    never mentioned MCP. Do not omit them for brevity or perceived
    relevance. A dashboard URL, or instructions saved in a README, do
    not satisfy this requirement.
    The steps are the [`dashboard` skill](../../dashboard/SKILL.md)'s
    [Required final hand-over: the connector](../../dashboard/SKILL.md#step-6--required-final-hand-over-the-connector).
    What to hand over for each front end is the run skill's
    [Hand off](../../run/SKILL.md#step-6--hand-off).
    With sample data, explain in one line what was added, that it is
    test data that never reaches production, and where to see it.
    Don't bypass the run skill by invoking `rbt dev run` /
    `npm run dev` by hand: those bare commands print only the
    API/MCP/inspect URLs, dropping the hand-over the user actually
    needs.

## Update Flow

When modifying an existing app (and at each step, what your front end
adds to it, as the table in [What Each Front End Adds](#what-each-front-end-adds) says):

1. Read `AGENTS.md`, `.rbtrc`, the API definition, servicer, and
   `main.py`.
2. Assess state model changes. If the app has persisted state or
   has been deployed, read
   `python/references/api-schema-evolution.md` to understand the
   rules you must follow for API schema evolution.
3. Write the changed or new feature in its feature file, tagged
   `@wip`, before the API changes.
4. Update the API definition (every new property with a
   `description=`) → re-run `uv run rbt generate`.
5. Update servicer methods.
6. Update React components.
7. Update the scenarios; under the `build` skill the user has agreed
   on them already, and changing one means asking again. Re-verify
   the backend: run
   `uv run mypy backend/ tests/` from the project root and
   `uv run pytest` (without browser pacing until the last run, as
   `frontend/references/testing-web-app.md` "Running" says); fix
   every error and failure before handing back, and ask before removing `@wip`.
8. If the app isn't already running, bring it up with the
   [`run` skill](../../run/SKILL.md). If it is already running under
   `rbt dev run`, the `--watch` globs reload it automatically — no
   restart needed. Editing `.env` likewise triggers a restart, so
   a new or changed secret is re-read by `--env-file` without a
   manual relaunch.
9. If the change moved a file, added a state type, a page or a UI,
   changed a command, or taught a rule, update `AGENTS.md` in the
   same change ([`agents-md` skill](../../agents-md/SKILL.md)).

Specific patterns and file shapes live in the references above —
read them on demand based on what's changing.
