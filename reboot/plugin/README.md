# Reboot Plugin

A plugin for building on [Reboot](https://reboot.dev) from your coding
agent. The same skills work in both **Claude Code** and **Codex**.

## Included Skills

| Skill                            | Description                                                                                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`build`](skills/build/)         | Build a Reboot app, or add to one, with you: features, then the model, then scenarios, then the implementation, stopping for your review after each |
| [`prototype`](skills/prototype/) | Build a whole Reboot app from a description in one go, without stopping for review                                                                  |
| [`mcp-app`](skills/mcp-app/)     | Build an MCP App for ChatGPT, Claude, VSCode, Goose, and others — starts `build` with the MCP front end chosen                                      |
| [`web-app`](skills/web-app/)     | Build a standalone Reboot Web App served at a URL — starts `build` with the web front end chosen                                                    |
| [`frontend`](skills/frontend/)   | The React side of a Reboot app: the generated client, a web app, MCP App UIs, and browser scenarios                                                 |
| [`run`](skills/run/)             | Run an existing Reboot app — detects MCP App vs. Web App and starts every process it needs                                                          |
| [`agents-md`](skills/agents-md/) | Give a Reboot app an `AGENTS.md` for coding agents and a one-line `CLAUDE.md` that imports it; kept current as the app changes                      |
| [`deploy`](skills/deploy/)       | Deploy a Reboot app to production — one container on Reboot Cloud that runs the backend and serves the built MCP Apps and web app                   |
| [`inspect`](skills/inspect/)     | Inspect a running Reboot app's persisted state from the CLI with `rbt inspect` — list state types, list state IDs, dump one actor as JSON           |
| [`python`](skills/python/)       | Reboot Python framework reference: proto- or pydantic-defined APIs, Servicers, contexts, refs, scheduling, and testing                              |
| [`upgrade`](skills/upgrade/)     | Upgrade an existing Reboot app to this plugin's Reboot version — applies migration steps, bumps pins, regenerates                                   |

The skill files are tool-agnostic. Claude Code invokes skills by
plugin-namespaced name (e.g. `/reboot:mcp-app`); Codex selects a
skill automatically from its `description`. Both read the same
`SKILL.md` files and `references/`.

## How references are read

Each `SKILL.md` is short and links its `references/`, saying when to
read each one; the agent opens a reference when its step needs it.
Nothing makes it open one. An agent that decides it already has
enough context can skip a reference, and with it a rule written only
there. Every reference is one link from a `SKILL.md`, never behind a
second link, which makes a skip less likely but does not prevent it.
A rule that must not be missed is stated in the `SKILL.md` at the step
that needs it, not only in a reference.

## Installation

The quickest path installs for whichever of Claude Code / Codex you
have — having only one is fine, the installer skips the other:

```bash
curl -fsSL https://reboot.dev/install.sh | bash
```

Restart your agent afterward so the new skills and configuration load.

If Codex is detected, the installer pauses to ask whether to disable
Codex's sandbox globally — a requirement to work around
[openai/codex#24933](https://github.com/openai/codex/issues/24933).
Decline (`n`) and the Codex install is skipped entirely; accept (`Y`,
the default) and the installer writes the opt-out into
`~/.codex/config.toml`. See [Differences in Codex vs. Claude Code](#differences-in-codex-vs-claude-code)
for the full rationale. For non-interactive installs (CI/CD), set
`REBOOT_PLUGIN_DISABLE_CODEX_SANDBOX=yes` (or `no`) to pre-answer
the prompt.

### Claude Code (manual)

Add the Reboot skills marketplace and install the plugin:

```bash
# 1. Add the Reboot skills marketplace (one-time).
claude plugin marketplace add reboot-dev/reboot-plugin

# 2. Install the plugin.
claude plugin install reboot@reboot-plugin
```

To auto-enable for your team, add to your project's
`.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "reboot-plugin": {
      "source": {
        "source": "github",
        "repo": "reboot-dev/reboot-plugin"
      }
    }
  },
  "enabledPlugins": {
    "reboot@reboot-plugin": true
  }
}
```

Or run from a checkout without installing:

```bash
git clone https://github.com/reboot-dev/reboot-plugin.git
claude --plugin-dir ./reboot-plugin
```

### Codex (manual)

`install.sh` uses Codex's native plugin system. Equivalent to:

```bash
# Register the marketplace (a local checkout, or the GitHub repo).
codex plugin marketplace add ./reboot-plugin   # or: reboot-dev/reboot-plugin

# Install the plugin (skills and hooks are picked up from the bundled
# .codex-plugin/plugin.json + .agents/plugins/marketplace.json).
codex plugin add reboot@reboot-plugin
```

`install.sh` then merges a small marked region into `~/.codex/config.toml`
that:

- enables hooks (`features.hooks = true` — off by default),
- prepends the plugin's pinned tool shims (`uv`, `node`, `rbt`, …) to
  PATH for every subprocess via `shell_environment_policy.set.PATH`.
  Codex SessionStart hooks can't modify PATH the way Claude Code's can,
  so this is how the bin/ prepend is wired. `set` replaces PATH
  wholesale, so the install-time PATH is baked in after the plugin's
  bin/ — re-run `install.sh` to refresh it, and
- disables Codex's sandbox (`sandbox_mode = "danger-full-access"`)
  to work around
  [openai/codex#24933](https://github.com/openai/codex/issues/24933);
  see the [Differences](#differences-in-codex-vs-claude-code) section
  for context. `install.sh` asks for explicit consent before writing
  this; if you install manually you must add it yourself.

If you check out the plugin and work inside it, the bundled
`.agents/skills` directory makes Codex discover the **skills** with no
install at all (skills only — hooks and the PATH prepend still need the
full install).

## Differences in Codex vs. Claude Code

The skills behave identically; three pieces of lifecycle automation
differ because of Codex limitations:

- **Codex sandbox must be disabled.** The plugin's main commands
  (`rbt dev run`, `rbt generate`, …) hang silently inside Codex's
  default sandbox because of an upstream Codex bug that breaks Python
  asyncio cross-thread wakeups —
  [openai/codex#24933](https://github.com/openai/codex/issues/24933).
  Until that is fixed, the only way to make the plugin work under
  Codex is to set `sandbox_mode = "danger-full-access"` in
  `~/.codex/config.toml`. `install.sh` writes this for you after
  asking for explicit consent, because the setting is **global**:
  it affects every Codex session on the machine, not just sessions
  using the Reboot plugin. If you decline at the prompt, the Codex
  install is skipped entirely (a Codex install without this opt-out
  cannot run the plugin's main commands). You can undo the change
  any time by deleting the `# >>> reboot-plugin (managed) >>>` …
  `# <<< reboot-plugin (managed) <<<` region from
  `~/.codex/config.toml`.
- **No PreToolUse auto-approval.** Claude Code auto-approves the
  plugin's own dev commands to cut down on prompts. Codex PreToolUse
  hooks can only _deny_ a tool, never approve one, so there is no
  equivalent — reduce prompts with Codex's own `approval_policy` /
  `sandbox_mode` (e.g. `workspace-write` with network access) instead.

## Usage

Once installed, just describe what you want to build:

```
Build a todo list MCP App with drag-to-reorder
```

In Claude Code you can also invoke a skill directly, e.g.
`/reboot:mcp-app Build a todo list app` — plugin skills are
namespaced by the plugin's name. Either way the builder skills
settle the design first — they analyze your description and state the
state model and method map they are about to build, so you can redirect
before the code exists.

## Skill reminders

In sessions running inside a Reboot project (the working directory, or
an ancestor, holds a `.rbtrc`), the plugin injects a short reminder
into the agent's context — at session start, after compaction, and
again whenever it has scrolled out of the transcript's recent tail —
to read the plugin's skill references (including Reboot's standard
library) instead of inferring Reboot behavior from trial and error.
See [`hooks-handlers/remind.sh`](hooks-handlers/remind.sh); it works
identically in Claude Code and Codex.

## What the plugin runs and downloads

Hooks (registered in [`hooks/hooks.json`](hooks/hooks.json)):

- **SessionStart** puts the plugin's `bin/` shims first on `PATH`, only
  inside a Reboot project. It writes one `export PATH=…` line.
  Elsewhere the shims come after the system's binaries.
- **SessionStart** and **UserPromptSubmit** inject the skill reminder
  described above, only inside a Reboot project.
- **PreToolUse** auto-approves three things and nothing else:
  this plugin's own `reboot:` skills; read-only calls (`Read`, `LS`,
  `Glob`, `Grep`, and `ls`/`cat`/`head`/`tail`/`find`/`wc`/`file`/`stat`)
  on files under the plugin's `skills/`; and the dev commands of the
  `run` and `dashboard` skills, only when they run inside a Reboot
  project. Outside a Reboot project it exits at once for any call that
  is not one of the first two, unless a Bash command starts with `cd`
  into a Reboot project. Every other tool call gets the normal
  permission prompt.

None of the hooks makes a network call.

Downloads: the shims in `bin/` install pinned tools on first use, into
`~/.claude/plugins/data/reboot/`. Each version is set in its install
script in [`lib/`](lib/):

| Tool                   | Downloaded from                                                |
| ---------------------- | -------------------------------------------------------------- |
| uv                     | astral.sh                                                      |
| Node.js                | nodejs.org                                                     |
| Envoy                  | github.com (Linux), archive.tetratelabs.io (macOS)             |
| cloudflared            | github.com                                                     |
| portless               | the npm registry                                               |
| the Reboot CLI (`rbt`) | PyPI, through `uvx`                                            |
| MCPJam Inspector       | the npm registry, through `npx`, when the `run` skill opens it |

The plugin sends no telemetry.

## Repository Structure

```
plugin/
├── .agents/
│   ├── plugins/
│   │   └── marketplace.json  # Codex marketplace catalog (single-plugin)
│   └── skills -> ../skills   # Codex repo-bundled skill discovery
├── .claude-plugin/
│   ├── marketplace.json      # Claude Code marketplace (single-plugin)
│   └── plugin.json           # Claude Code plugin manifest
├── .codex-plugin/
│   └── plugin.json           # Codex plugin manifest (skills); see
│                             # "Differences in Codex vs. Claude Code"
│                             # above for how PATH is wired under Codex
├── LICENSE
├── README.md
├── assets/
│   └── icon.png              # listing icon (Claude and Codex)
├── install.sh                # installs for Claude Code and/or Codex
├── bin/                      # pinned tool shims (uv, node, rbt,
│                             # cloudflared, portless, …)
├── lib/                      # shim install scripts
├── hooks/
│   ├── hooks.json            # hook registrations (Claude Code + Codex)
│   └── auto-approve.sh       # Claude Code PreToolUse auto-approval
├── hooks-handlers/           # SessionStart PATH prepend (Claude Code)
│                             # and the skill reminder (both CLIs)
└── skills/
    └── <name>/
        ├── SKILL.md          # skill definition (YAML frontmatter)
        ├── agents/
        │   └── openai.yaml   # Codex skill-selector metadata
        └── references/       # progressive-disclosure docs
```

## License

Apache-2.0
