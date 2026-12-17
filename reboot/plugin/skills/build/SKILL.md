---
name: build
description: 'Build a Reboot application, or add to or change one that exists, together with the user and a little at a time. The default for any request to build, create or make an app, and for any new capability or change of behavior in an existing Reboot app ("build me a todo app", "add transfers", "users should be able to..."), before touching its API or code. Works in phases: the features'' titles and descriptions, then the model, then the scenarios, then the implementation. After each phase it shows the user the result, in the dashboard or the running app, and stops until they say to go on. Every decision about the features, the model and the scenarios is the user''s. Use the `prototype` skill instead only when the user asks for a prototype, a demo, or a whole app in one go.'
argument-hint: [<app-or-feature-description>]
allowed-tools: Bash, Read, Write, Glob, Grep, Edit
---

# build — Build a Reboot Application With the User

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

Build a Reboot application, or a change to one, in four phases. Each
phase writes one thing, and the user reviews it before the next phase
starts:

| Phase             | You write                                           | The user reviews                                                                  |
| ----------------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1. Features       | feature titles and descriptions                     | the dashboard's Features page                                                     |
| 2. Model          | state types, their properties and their methods     | the dashboard's Models page                                                       |
| 3. Scenarios      | the scenarios of each feature                       | the dashboard's Features page                                                     |
| 4. Implementation | servicers and frontend, until every scenario passes | the running app, its recordings, and which method calls which, on the Models page |

After phase 4, ask what to build next and start again, until the user
says they are done.

## Rules for Every Phase

1. **Stop at the end of every phase.** Show what you wrote, end the
   message with the phase's question, and end your turn. Write
   nothing of the next phase until the user has answered yes. This
   holds in auto mode, and when nobody is there to answer: no answer
   is not a yes.
2. **Anything but a plain yes is another round.** Make the change the
   user asks for, show the result, ask the same question, and end
   your turn again. Repeat for as many rounds as it takes.
3. **A yes covers one phase.** A yes to the features is not a yes to
   the model. A description of the whole app in the first message is
   not a yes to any phase.
4. **The decisions are the user's.** Never guess one, and never leave
   one for the user to find in the code. Ask: say what the choices
   are, what each one leads to later, and which one you recommend.
   Two kinds of decision are always theirs:

   - **How the business works:** who may see or do something, what
     happens when a limit is reached, whether an action can be undone,
     what a person is told, what is kept and for how long.
   - **Everything in the model**, also when the reason is technical:
     which state types there are and what each one holds, splitting or
     joining them, every property and method, whether a method is a
     reader, a writer, a transaction or a workflow, how a collection
     is stored, and every index. Do not call one of these a detail, and
     do not make one quietly because a page or a test needs it.

   Only how the code inside the servicers and the pages is written is
   yours.

5. **Write only what the phase needs.** No API file while the features
   are in review, no servicer while the model is. Add no feature,
   property, method or scenario "for later": mention the idea in chat
   instead.
6. **This skill never skips a review.** When the user asks to build
   without questions, tell them that `/reboot:prototype` does that,
   and end your turn.

Write what the user reviews as the
[design guide](references/designing-the-model.md#writing-the-design-for-a-human-reader)
says: in the app's own words, with the reason for each choice, and
without this skill's terms.

### Showing a dashboard page

Each review happens on a page of the developer dashboard, at the
dashboard's URL with the page on the end: `/#/features`, `/#/models`
or `/#/changelog`. Give the user the link and open it for them:

```sh
uv run python -m webbrowser -t "<dashboard-url>/#/features"
```

Starting the dashboard opens a page by itself; do not open a second
one then. In chat, list what is on the page in a line each, so that
the user knows what to look at. If the dashboard is not available,
put the whole of what you wrote in chat instead. The user still
reviews it.

## Before Phase 1

- **No description?** Ask the user to describe the application, or
  the feature they want to work on, and end your turn.
- **A new app** (no `.rbtrc`): settle which front end it has, with
  [`references/choosing-the-front-end.md`](references/choosing-the-front-end.md).
  If the user started from `/reboot:web-app` or `/reboot:mcp-app`, it
  is settled.
- **An app that exists:** read its `AGENTS.md`, `.rbtrc`, API files
  and feature files, and the servicers and pages the change touches.
  When the user asks for several features, or for one that splits
  into smaller ones, list them in the order they build on each other,
  ask which one to start with, and end your turn. Take one feature
  through the phases at a time.

Then start the dashboard with the
[`dashboard` skill](../dashboard/SKILL.md). For a new app it writes the
few files it needs; write no others yet. Start it before you change
the API, so that its Changelog page lists the changes.

## Phase 1 — Features

**A new app:** write one to three features, the fewest that make the
application useful to someone. Mention what else the description
implies in one line of chat, and write nothing for it.

**An app that exists:** a new feature gets its own file. A change to a
feature that is already written goes straight to Phase 2, unless the
feature's title or description is no longer true: then correct it and
ask for the review.

Write each feature as `tests/<capability>.feature`, named for the
activity (`transfers.feature`, not `bank.feature`), with a title and a
description, tagged `@wip`:

```gherkin
@wip
Feature: Customers can transfer money between accounts
  A customer moves money from one of their accounts to another
  account of the bank in one step, which is how they pay someone
  without a withdrawal and a deposit that could come apart.
```

The title is a sentence about what a person can do. The description
says who does it, why, and what they see when it worked. **Write
nothing else:** no rules, no background, no scenarios. Do not add the
file to a test module yet either, because `pytest` fails on a module
whose features have no scenarios.

**Show** the Features page. **Ask:** "Are these the right features, or
should we add, drop or change any? If they are right, I'll start on the
model." End your turn.

## Phase 2 — Model

The model is the state types the features need, each with its
properties and its methods. Read first:

- [`references/designing-the-model.md`](references/designing-the-model.md):
  how to decide the state types, their properties and their methods;
- the references
  [`build-steps.md`](references/build-steps.md#which-references-to-read-and-when)
  lists under "Before writing the API definition", and what
  [each front end adds](references/build-steps.md#what-each-front-end-adds)
  to the design and the API;
- when the app has saved state or has been deployed,
  [`api-schema-evolution.md`](../python/references/api-schema-evolution.md):
  what may change in an API.

Write the API definition under `api/`, with only what the features in
review need. Give every state type, property and method a description:
the dashboard shows it beside the name. Before you show the model,
go through each page and each tool the features need, and check that
the model answers everything it has to show, including who is signed
in. What you miss here stops the implementation later. Then run
`uv run rbt generate`. Write no servicer.

**Show** the Models page, and for an app that exists the Changelog page
too, which lists what changed. In chat, say what each state type is,
and who may call each method, which the page does not show. For each
choice in the model that could have gone another way, such as one type
or two, or how a collection is stored, say what the other way was and
what each leads to. Nothing calls anything yet, so
say that the page shows no calls, and may say that it found no
servicers, until the implementation.

**Ask:** "Is this the right model, or should we change something? If it
is right, I'll write the scenarios." End your turn.

When a change to an app needs no change to its model, say so in one
line and go on to Phase 3 without stopping: there is nothing to review.

## Phase 3 — Scenarios

A scenario is one concrete situation and what must happen in it. Read
[`testing-features.md`](../python/references/testing-features.md)
first, and
[`testing-web-app.md`](../frontend/references/testing-web-app.md) when
the web app is part of the change.

Write the scenarios into the feature files:

- **Write the fewest scenarios that cover what the user has to
  decide:** the main flow, who is refused, and what happens at each
  limit. Write one scenario per situation, named for it ("A transfer
  for more than the source account holds"). Do not write one situation
  twice, once for the backend and once for the web app: the web app
  scenario can assert on the backend's state too.
- **Everything a person does or sees in the web app gets a scenario
  that tests it there.** The scenario opens the web app, does what the
  person does, and asserts on what the page shows. Running it records a
  video, and a screenshot of each assertion. A backend scenario does
  not replace it. These steps drive a web app only: for an MCP App,
  write the scenarios on the methods its tools call.
- **A `Rule` only for a real invariant** of the business, such as
  "a transfer never creates or loses money".
- **Show a changed scenario** of an app that exists in chat, as it was
  and as it is now.

If a scenario needs a method or a property that the model does not
have, do not add it here: a yes to the scenarios is not a yes to the
model. Go back to Phase 2 with that change, and say which scenario
needs it. Write the rest of the scenarios once the user has said yes
to the model.

Do not run the scenarios: nothing implements them yet.

**Show** the Features page. In chat, list every scenario with the
decision it makes, and ask about each one you are not sure of. For a
web app, also say which pages it will have.

**Ask:** "Is this how it should behave? Please look at each scenario. If
they are right, I'll start the implementation." For an app that exists,
also ask: "Should I run only this feature's scenarios or the whole
suite?", and recommend the whole suite. End your turn.

## Phase 4 — Implementation

The user does not review the code, so do not stop to show it. Follow
[`references/build-steps.md`](references/build-steps.md): its
[Step-by-Step Build Flow](references/build-steps.md#step-by-step-build-flow)
for a new app, its [Update Flow](references/build-steps.md#update-flow)
for one that exists. Add each new feature file to the
`scenarios(...)` call of a test module, as `testing-features.md`
shows. Run the scenarios and fix **the code** until they
all pass, and `uv run mypy backend/ tests/` passes too. Run the whole
suite for a new app, and what the user chose for one that exists
(`uv run pytest -m wip` runs this feature's alone).

**Stop in the middle of the implementation** when:

- **A scenario has to change.** Change it, and stop. Deleting a
  scenario, tagging it `@blocked` and making it assert less are
  changes too. Never do any of them to make the suite pass.
- **The model has to change**, in any way and for any reason. Change
  the API, and stop.
- **A decision about how the business works comes up that no scenario
  covers.** Write a scenario for the answer you recommend, and stop.

Then say what you found, what you changed and why, what else would have
worked, and what each choice leads to. Show the dashboard page it is
on, ask whether that is right, and end your turn. Go on
with the implementation once the user has said yes.

When the scenarios pass, review the result with the user:

1. **Start the app** with the [`run` skill](../run/SKILL.md) and hand
   it over as that skill says. Say what to try first, and ask the user
   to judge how it looks and feels: no scenario can.
2. **Show the Models page**, which now shows which method calls which.
3. **Point to the recordings** on the Features page: the videos and
   screenshots of the scenarios that used the web app.

**Ask:** "Does it do what you meant, or should we change something?" End
your turn.

A change goes back to the first phase it touches: a new capability to
Phase 1, new state to Phase 2, different behavior to Phase 3. A change
to the look alone stays in Phase 4. On a yes, take the `@wip` tags off.
Leave `@blocked` tags where they are.

## What Next

Ask what to build next, and name the ideas that came up and were left
out. Start again from [Before Phase 1](#before-phase-1), as an app that
exists. Keep going until the user says they are done.
