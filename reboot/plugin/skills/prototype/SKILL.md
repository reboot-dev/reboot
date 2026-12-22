---
name: prototype
description: "Build a whole Reboot application from a description in one go, without stopping for the user to review each part. Use only when the user asks for this skill by name, or asks for a prototype, a demo, a proof of concept, or a whole app at once without questions. For any other request to build or change a Reboot app, use the `build` skill, which agrees on the features, the model and the scenarios with the user first. Settles the front end (a web app, an MCP App used from an AI chat client such as Claude or ChatGPT, or both), shows the design once, then writes the features, API, servicers, frontend and scenarios and runs the app."
argument-hint: [<app-description>]
allowed-tools: Bash, Read, Write, Glob, Grep, Edit
---

# prototype — Build a Whole Reboot Application in One Go

> **Version notices:** if `rbt` reports a version mismatch or that a
> newer Reboot is available, the [upgrade skill](../upgrade/SKILL.md)
> says how and when to react.

> **Plugin tools:** the plugin's pinned tools (`rbt`, `uv`, `uvx`,
> `node`, `npm`, `envoy`, `cloudflared`, `portless`,
> `mcpjam-inspector`) are in `../../bin` relative to this file. If
> that directory is not the first entry on PATH, put it first in
> every command, for example `PATH="<plugin>/bin:$PATH" rbt dev run`.
> Calling `<plugin>/bin/rbt` alone is not enough, because
> `rbt dev run` looks up `envoy` and `npm` on PATH. Under Codex on
> Linux, ask to run `rbt` commands outside the sandbox; inside it they
> hang (openai/codex#24933).

Build a complete Reboot application from a user description, every
feature it implies, in one go. To build an application a feature at a
time, with the user reviewing the features, the model and the
scenarios, use the [`build` skill](../build/SKILL.md) instead.

This skill is the process. What it builds with lives in two other
skills, read at the step that needs them:

- the [`python` skill](../python/SKILL.md) for the backend: the API,
  servicers, state, sign-in, and the MCP App's front door and tools;
- the [`frontend` skill](../frontend/SKILL.md) for the React side: the
  generated client, the web app, and the MCP App UIs.

## Asking the User

Every question in this skill is one dialog, and three rules hold
for all of them:

- **The recommended option goes first.** The dialog pre-selects the
  first option, so what a person gets by pressing Enter is what the
  build recommends. A question with nothing to recommend keeps its
  default first.
- **A question that comes back with no choice** (nobody there, or the
  dialog was not delivered) takes the first option: say so in one
  line and go on.
- **A question the prompt already answers is not asked.** Take its
  answer in whatever words it comes ("just a website",
  "with sample data"). A prompt that says to build what you
  propose without asking ("build it as you propose") takes the first
  option of every question it leaves unanswered.

## Step 1 — Settle the Front End

Before anything else, settle which front end the app has. If the
project exists, or the user has already said, it is settled. Otherwise
read
[`choosing-the-front-end.md`](../build/references/choosing-the-front-end.md)
and do what it says. Write no file until the front end is settled. This
holds in auto mode too.

## Step 2 — Write the Features

Tell the user which features the description implies, in one message,
and go on without waiting. Write each one as `tests/<capability>.feature`
with its title, its description and its rules, tagged `@wip`, as
[`testing-features.md`](../python/references/testing-features.md) shows.
Its scenarios come with the build.

## Step 3 — Settle the Design

**Always settle the design before writing code.**

1. Analyze the user's description as
   [`designing-the-model.md`](../build/references/designing-the-model.md)
   says.
2. State the design you are about to build:

   - Application types: state shape (fields, types, tags).
   - Method map: which operations, which method type
     (Reader/Writer/Transaction/Workflow).
   - The design items of each front end you build: see
     [What Each Front End Adds](../build/references/build-steps.md#what-each-front-end-adds).

   Then ask "Build this design?", with these three options and no
   others:

   1. **Build it, with sample data**: test data so every page has
      something in it to try. Its description says, in the app's own
      nouns, that the data stays on this machine and never reaches
      production.
   2. **Build it, empty**.
   3. **Change something**: ask what to change, in plain text, and
      make the change. If the answer doesn't make clear whether to
      build with sample data or empty, show the design again with the
      same question.

   An alternative the design weighed goes in the design's text, not
   in the options.

3. Then go on to Step 4.

For a change to an existing app, read its current state first, then
state the changes.

## Step 4 — Build

Follow [`build-steps.md`](../build/references/build-steps.md): its
[Step-by-Step Build Flow](../build/references/build-steps.md#step-by-step-build-flow)
for a new app, its
[Update Flow](../build/references/build-steps.md#update-flow) for one
that exists. Build every feature fully: real authorizers, real data, and
every feature's scenarios passing.

When you hand the app over, say that the `build` skill adds the next
feature, and that production sign-in and deployment
([`deploy` skill](../deploy/SKILL.md)) come later. Ask before taking the
`@wip` tags off.
