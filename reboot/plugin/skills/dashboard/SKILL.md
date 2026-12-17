---
name: dashboard
description: Start the Reboot developer dashboard (`rbt dashboard`) for a project and show it to the developer. Puts the minimum files in place (a `pyproject.toml` depending on `reboot[dev]`, a `.rbtrc`, the API directory), starts the dashboard in a background shell if one is not already serving, shows it in Claude Desktop's Browser pane when the session has one (otherwise it opens itself in the system browser), and always tells the user its URL, to open themselves if they do not see it. In a cloud session, which is not supported, it stops and tells the user to develop locally, and goes on only if they insist. Use this while BUILDING an app — the dashboard watches the API directory from before anything is running, so the developer watches the API take shape as it is written. Not for running an app (see the run skill).
argument-hint: [<project-directory>]
allowed-tools: Bash, Read, Write, Glob, Grep, Edit
---

# dashboard — Start the Reboot Developer Dashboard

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

The developer dashboard is a web page, served by
`rbt dashboard`, that shows a Reboot application's API (the Models
page), its features as the `.feature` files under `tests/`
specify them (the Features page, with each feature's rules and
scenarios, the methods it uses, its `@wip` and `@blocked` marks, and
the recordings of its browser scenarios), and a changelog of how the
API has evolved. It reads the API and feature **files**, not a
running application, so it works from before the first API file is
written — which is exactly when to start it: bring the dashboard up
early in a build and the developer watches the API take shape while
you write it.

Use this skill when a build flow directs you here (the app
skill's build does, right before the API is written) or when
the user asks for the dashboard while an app is being built.

> This skill **starts the dashboard**, nothing else. It does not run
> the application — that is the [run skill](../run/SKILL.md).
> The dashboard is optional: if any step below fails, tell the user
> the dashboard is not available and carry on with whatever you were
> building. Do not stop the build to debug it.

> **A cloud session is not supported.** If
> `printenv CLAUDE_CODE_REMOTE` prints `true`, or you have tools named
> `mcp__remote-devices__Claude_Browser__*`, do what
> [In a cloud session](#in-a-cloud-session) says before Step 1.

## Step 1 — Locate the project

Work in the directory the user named, or the current directory. The
project root is the directory holding (or about to hold) `.rbtrc`.
Every command below runs from the project root.

Decide where the API files live or will live. In every scaffold this
plugin produces that is `api/` at the project root; only deviate if
the project visibly keeps its API elsewhere (look for the
`generate <dir>` line in an existing `.rbtrc`).

## Step 2 — The minimum files

`rbt dashboard` needs three things on disk. In a build flow the
scaffolding step has already created all of them — check, and only
create what is missing:

1. **`pyproject.toml` depending on `reboot` and, in its dev group,
   `reboot[dev]`** (plus `.python-version`), so `uv run rbt`
   resolves. `rbt dashboard` refuses to start without the
   `reboot[dev]` extra, which carries what its Features page runs
   on; a project that pins only `reboot` gets `reboot[dev]` added at
   the same version. If missing, create both files following the
   templates in `../python/references/lifecycle-project-setup.md`.
2. **`.rbtrc`.** Everything the dashboard reads of the project comes
   from here: the API directory from the `generate <dir>` line, and,
   for its code checks, the application from `dev run --application=`
   and the generated Python from `generate --python=`. The file's
   location is also the project anchor (working directory and `.rbt/`
   state directory). Without a `generate <dir>` line, `rbt dashboard`
   refuses to start. If there is no `.rbtrc` yet, create a stub the
   later scaffolding will extend:

   ```
   generate api/
   generate --python=backend/api/
   dev run --application=backend/src/main.py
   ```

3. **The API directory** from Step 1 (`mkdir -p api`). It may be
   empty — the dashboard watches it and picks up files as they
   appear.

If `uv` is not on PATH (it always is under this plugin, whose `uv`
shim installs it on demand), install it first:

```sh
curl -LsSf https://astral.sh/uv/install.sh | sh
```

## Step 3 — Is a dashboard already serving?

Where the dashboard serves depends on `.rbtrc`. With
`dashboard --default-config=portless` (every `.rbtrc` these skills
write has it; see `../python/references/lifecycle-rbtrc.md`) it is
`https://dashboard-<app>.localhost/`, `<app>` being the `.rbtrc`'s
`dev run --application-name`, through the portless proxy, which
must be running: check on it, and start it, as the run skill's
"Named URLs with portless" section says, before Step 5. Without
that line, or with `--config=ports`, it is `http://127.0.0.1:9871/`.
Either forwards to
wherever its page is. Probe it:

```sh
curl -sf -o /dev/null --max-time 2 https://dashboard-<app>.localhost/
```

If that succeeds, a dashboard is already up — do not start a second
one. Skip Step 5 and show the one that is up, as Step 6 says.

(Without portless, if port 9871 is held by something that is _not_
this project's dashboard — rare — start on another port with
`--port=<port>`. Under portless the port is a free one behind the
name.)

## Step 4 — Where the page will be shown

The dashboard is shown in one of two places, or, in a cloud session,
nowhere, and which it is decides how Step 5 starts it. Check in this
order:

1. **The session runs in the cloud**: `printenv CLAUDE_CODE_REMOTE`
   prints `true`, or you have tools named
   `mcp__remote-devices__Claude_Browser__*`. This session, the
   dashboard and any app the `run` skill starts are on a machine that
   is not the developer's. Their browser cannot reach it, and neither
   can the Browser pane those tools drive, which is on their computer.
   Nothing can be shown, and a cloud session is not supported: see
   [In a cloud session](#in-a-cloud-session).
2. **You have Claude Desktop's Browser pane**: any tool whose name
   starts with `mcp__Claude_Browser__`. A tool that is only listed as
   deferred (its name is shown but it cannot be called yet) counts.
   Before Step 6, load the pane's tools with one `ToolSearch` call:
   query `mcp__Claude_Browser__`, `max_results` 64; and the tool that
   brings the pane on screen with another: query
   `select:mcp__ccd_view__show_pane`. The session runs
   in the Claude desktop app on the developer's own machine, and the
   dashboard belongs in the pane beside the conversation, not in a
   browser window somewhere else.
3. **Neither**: a terminal, an IDE, Codex, or any other session with
   no such tool. The dashboard goes to the system browser, which
   `rbt dashboard` opens itself.

For the pane, go by the tools and nothing else. Do not work out the
client from environment variables: `CLAUDE_CODE_REMOTE` says that the
session is in the cloud and nothing about a pane, a desktop session
over SSH has no pane, and an organization can turn the pane off, so a
session can be in the desktop app and still have nowhere to show the
page. Tools named `mcp__remote-devices__Claude_Browser__*` are not the
pane: their names do not start with the prefix, and they mark a cloud
session, as above.

### In a cloud session

A cloud session is not supported. Unless the user has already said in
this conversation that they want to continue anyway, stop now, before
doing anything else, and tell them so. For example:

> Reboot isn't supported in a cloud session. Use local development
> instead, so that you can view your dashboard and your application
> on localhost.

Then end your turn. Do not start the dashboard, and do not go on with
the build.

Go on only if the user answers that they want to continue anyway. They
may have their own way around the limitation; that is outside what
these skills support, so do not suggest one, set one up or walk them
through it. Once they have said so, do not raise it again: the
dashboard is still started (Step 5), and no page is opened (Step 6).

## Step 5 — Start the dashboard

From the project root, in its own background shell. With the Browser
pane, where you show the page yourself, and in a cloud session, where
there is no browser to open:

```sh
uv run rbt dashboard --no-open
```

`--no-open` keeps `rbt dashboard` from opening the system browser as
well. Reboot 1.7.2 and earlier does not have the flag. The version is
the `reboot` pin in `pyproject.toml` (Step 2), or what
`uv run rbt --version` prints if the pin is not one exact version. On
1.7.2 or earlier, start it without the flag, and it opens one tab in
the system browser besides the pane.

With neither:

```sh
uv run rbt dashboard
```

Either way it takes the API directory from the `generate <dir>` line
in `.rbtrc` (Step 2), spelled relative to the project root — that is
how file names are shown in the dashboard.

It prints `Your dashboard is at <URL>` immediately and keeps
running; wait
until the probe from Step 3 succeeds before calling it up. It stays running for the life of the
session — leave it alone afterwards; it never needs a restart when
code changes.

If it fails to come up (for example the local Envoy check fails
because neither Docker nor an `envoy` executable is available, or
the user declined portless and the proxy is not running: then
`uv run rbt dashboard --config=ports`, on the plain port), warn
the user in one sentence and continue the build without it.

## Step 6 — Show it and hand over the URL

**With the Browser pane**, as soon as the probe from Step 3 succeeds,
do all of these, in this order, before you write or run anything else:

1. List the pane's tabs with `tabs_context`. A tab already at the
   dashboard's origin is the dashboard, left open by an earlier step
   or session: keep it and open nothing.
2. Otherwise open it: call `preview_start` with `url` set to the
   dashboard's URL, which opens a tab in the pane and returns the
   tab's `tabId`. If the pane has no `preview_start`, call
   `tabs_create` and then `navigate` on the new tab with the URL.
3. Call `mcp__ccd_view__show_pane` with `pane` set to `preview`, in
   both cases above. Opening a tab loads the page and can leave the
   pane hidden; this call puts it on screen.
4. Send the user the message with the URL, described below.

Open it once. Never open the system browser as well (no `open`,
`xdg-open` or `python3 -m webbrowser`), and do not open the page again
when the dashboard or the application restarts: the page reconnects by
itself. The page is for the developer; do not read or screenshot it to
check on it, since the probe already says it is serving.

If the pane refuses the page (under portless, a certificate the pane
does not trust is the likely reason), or has no tool that opens one,
say so in one sentence and give the URL, which the developer can open
in any browser.

**With neither**, do not open the page yourself. `rbt dashboard` opens
it in the browser once it is serving, unless a tab is already showing
it or the developer chose "Don't reopen automatically"; opening it as
well gives the developer two tabs.

**In a cloud session**, open nothing. Tell the user the dashboard is
running on the cloud machine, and give its address
(`https://dashboard-<app>.localhost/`, or `http://127.0.0.1:9871/`) as
an address on that machine, not as a link for them to open. Step 4 told them why; do not say it again. Then get
on with the build.

**Outside a cloud session**, whichever way the page was opened, tell
the user the dashboard is up, what it is for, and where it is — e.g.
"Developer dashboard (watch the API as I build it) at
https://dashboard-<app>.localhost/. Open that URL if you don't see
it." Never leave the URL out: nothing confirms that the page loaded in
front of the developer, and they cannot ask about a window they do not
know they should have. Then get on with the build.

If the developer says later that they see no dashboard, give them the
URL; that always works.

## Showing a specific part of the dashboard

Every part of the dashboard has a URL of its own, so the developer can
be shown the thing being worked on and not only the dashboard. The
steps of the `app` and `feature` skills that show the developer
something give the URL to use. This section says how to go to a URL,
and lists the URLs for when the user asks to see something else.

**With Claude Desktop's Browser pane** (Step 4), call `navigate` on
the dashboard's tab with the whole URL, origin included. The tab is
the one Step 6 opened, by its `tabId`, or the tab at the dashboard's
origin in `tabs_context`; if there is none, open one at the URL the
way Step 6 opens the dashboard. Only the part after `#` changes, so
the page does not reload. Say in your message what you showed: the
pane may be hidden behind something else, and navigating does not
bring it back.

**Without the pane**, open nothing. Give the URL in your message, so
one click takes the user to it.

**In a cloud session** (Step 4), do neither, and skip the step that
sent you here: the developer cannot see the dashboard, and no URL
would take them to it.

Go to a URL when a step says to, or when the user asks to see
something, and at no other time. The developer reads the dashboard
while you work, and a page that moves each time you touch a file is
taken out from under them.

When the user asks to see something, these are the URLs, after the
dashboard's origin (`https://dashboard-<app>.localhost`, or
`http://127.0.0.1:9871`):

| To show                             | URL after the origin                                                        | Example                                                          |
| ----------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| The model, as a whole               | `/#/models`                                                                 |                                                                  |
| A state type                        | `/#/models?type=<package>.<StateType>`                                      | `/#/models?type=bank.v1.Account`                                 |
| A method                            | `/#/models/<state type>.<method>?type=<state type>.<method>`                | `/#/models/bank.v1.Account.deposit?type=bank.v1.Account.deposit` |
| A data type (a `Model` not a state) | `/#/models?type=<package>.<defining file's name>.<Model>`                   | `/#/models?type=bank.v1.bank.CustomerAccount`                    |
| The features, as a whole            | `/#/features`                                                               |                                                                  |
| A feature                           | `/#/features/<the .feature file's path from the project root>`              | `/#/features/tests/transfers.feature`                            |
| A rule of a feature                 | the feature's URL, then `/rules/<n>`, counting from 1                       | `/#/features/tests/transfers.feature/rules/2`                    |
| A scenario                          | the feature's URL, then `/scenarios/<line>`, the line its `Scenario:` is on | `/#/features/tests/transfers.feature/scenarios/46`               |
| The changelog                       | `/#/changelog`                                                              |                                                                  |

A URL that names nothing the dashboard has shows the page without the
thing and says nothing, so take the names from the files: the path
and the line from the feature file; from the API file, the package,
which is its directory under the API directory with dots for the
slashes, and the state type, which is the name `API(...)` gives it
(`bank.v1` and `Account` for `Account=Type(...)` in
`api/bank/v1/account.py`). The API directory is `api/` unless the
`generate <dir>` line in `.rbtrc` names another one (Step 1). A data
type takes the package and the name of the file that defines its
`Model`, which is not always the file that uses it: an
`OutOfStockError` defined in `api/shop/v1/shop.py` is
`shop.v1.shop.OutOfStockError` wherever a method names it,
`api/shop/v1/warehouse.py` included.
