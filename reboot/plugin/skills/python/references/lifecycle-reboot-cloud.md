---
title: Deploy on Reboot Cloud
impact: MEDIUM
impactDescription: Production deployment target — needed when an app graduates beyond `rbt dev run` or a single-machine `rbt serve`.
tags: deploy, cloud, rbt-cloud, scaling, secrets, dockerfile, api-key, login, logout
---

## Deploy on Reboot Cloud

> **What it is:** Reboot Cloud is the easiest place to deploy a
> Reboot application. It takes a Dockerfile, builds and pushes the
> image to a managed registry, then runs the app with automatic
> partitioning across a cluster of machines — horizontal scaling
> and high-availability failover (~seconds) come built-in,
> backed by Reboot's transactional safety guarantees.

Reboot Cloud is the hosted deployment target for Reboot apps. The
alternative is `rbt serve` on your own infrastructure (EBS or
EFS); that runs on a **single machine** and can only scale
vertically. Reboot Cloud scales out: it shards an app's state
machines across the cluster automatically, so the same code that
ran under `rbt dev run` keeps working at multi-machine scale
without sharding logic in user code.

## When to Reach for Cloud vs. `rbt serve`

| Feature                | `rbt serve` (EBS)        | `rbt serve` (EFS) | Reboot Cloud  |
| ---------------------- | ------------------------ | ----------------- | ------------- |
| Physical backups       | Yes                      | Yes               | Yes           |
| Replication            | Within availability zone | Within region     | Within region |
| HA failover            | ~minutes                 | ~seconds          | ~seconds      |
| Vertical scaling       | Yes                      | Yes               | Yes           |
| **Horizontal scaling** | **No**                   | **No**            | **Yes**       |

Pick `rbt serve` when one machine is enough and you want full
control of the host. Pick Reboot Cloud when you want a managed
deployment, need to scale beyond a single machine, or just want
the shortest path from `rbt dev run` to production.

## Getting Access

Sign up at [`cloud.reboot.dev`](https://cloud.reboot.dev/) and create
(or join) an organization. Every `rbt cloud` subcommand then
authenticates in one of two ways:

- **A sign-in**, for a person at their own machine: `rbt login`
  once, and `rbt cloud` commands use it. See
  [Signing In](#signing-in-rbt-login-and-rbt-logout).
- **An API key**, for CI and other machines nobody signs in on:
  create one in the Cloud console and export it as
  `REBOOT_CLOUD_API_KEY`. An API key takes precedence over a sign-in.
  The environment variable is preferred over passing `--api-key` on
  the command line: a value passed on the command line — even via
  `--api-key=$VAR` — is visible in the host's process listing (e.g.
  `ps`), whereas the environment variable is not.

For organizations with strict compliance requirements, Reboot
Cloud can also be deployed onto an enterprise-owned Kubernetes
cluster — same managed runtime, self-hosted control plane.
Contact Reboot via the Discord community or
[`docs.reboot.dev`](https://docs.reboot.dev) to set that up.

## Signing In: `rbt login` and `rbt logout`

`rbt login` signs a person in to Reboot Cloud through their browser
and keeps the sign-in in `~/.config/reboot/credentials.json` (under
`$XDG_CONFIG_HOME` if set), one entry per Cloud URL. `rbt cloud`
commands use it when no API key is given. `rbt logout` removes it and
asks Reboot Cloud to revoke it.

```sh
rbt login                # Opens a browser; nothing to copy.
rbt login --no-browser   # Prints a URL; paste back the code it shows.
rbt logout
```

Rules for an agent:

- **Don't run `rbt login` yourself.** It needs a person: it waits (up
  to 10 minutes) for someone to sign in in a browser, and with
  `--no-browser` it also reads a code from the terminal. Ask the user
  to run it in their own terminal.
- **Pick the flag for them.** If the user's browser is on another
  machine (SSH session, remote workstation, container), tell them to
  use `--no-browser`; a plain `rbt login` there waits for a browser
  that can't reach it.
- **Recognize "not signed in".** An `rbt cloud` command that fails
  with `Not signed in to the Reboot Cloud` has neither a sign-in nor
  an API key. Ask the user to run `rbt login` (or to provide
  `REBOOT_CLOUD_API_KEY`), then rerun the command.
- **Never read, print or commit `credentials.json`.** It holds tokens
  that are the user. CI and other unattended machines use an API key,
  not a sign-in.

## Deploying: `rbt cloud up`

The app needs a `Dockerfile` at the project root that builds the
backend image — see
[`lifecycle-dockerfile.md`](lifecycle-dockerfile.md) for the
canonical layout. `rbt cloud up` builds it, pushes it to Reboot's
managed registry, and rolls out a new revision:

```sh
export REBOOT_CLOUD_API_KEY=<your-key>
rbt cloud up \
  --application-name=my-app \
  --organization=my-org \
  --size=xsmall
```

- `--application-name` names the app inside your organization;
  the same value is used to refer to it on later `cloud`
  subcommands. (`--name` is a deprecated alias and prints a
  warning — write `--application-name` in fresh scripts.)
- `--organization` is required the **first** time an app is
  created; once it exists, subsequent `up` calls can omit it.
  Creating an app requires a valid payment method on the
  organization.
- `--size` picks the application footprint: `xsmall` (default),
  `small`, `medium`, `large`, `xlarge`.
- `--dockerfile=./Dockerfile` (default) picks the Dockerfile.
  `--docker-build-arg=KEY=VALUE` (repeatable) forwards build
  args.

On success, `rbt cloud up` prints three URLs:

```text
  Your API is available at:      https://<application-id>.prod1.rbt.cloud:9991
  MCP clients can connect at:    https://<application-id>.prod1.rbt.cloud:9991/mcp
  You can inspect your state at: https://<application-id>.prod1.rbt.cloud:9991/__/inspect
```

The `__/inspect` page is the production equivalent of the inspect
page `rbt dev run` exposes locally — it shows live state and
recent calls. For the same state from the terminal (scriptable,
pipeable), use `rbt inspect` against this app's API URL — see the
[inspect skill](../../inspect/SKILL.md).

## Secrets: `rbt cloud secret set/list/delete`

Cloud secrets are delivered to the app as environment variables via
`rbt cloud secret set/list/delete`. `lifecycle-secrets.md` is the
canonical doc — it covers the full command shape (including batching
every secret into one `set` so the backend rolls out only once, and
why no follow-up `rbt cloud up` is needed), the reserved
`REBOOT_*`/`RBT_*` names, and how the app reads the values
(`os.environ["KEY"]`).

## Logs: `rbt cloud logs`

`rbt cloud logs` streams application logs from the cluster.
Supports filtering by revision and `--follow` for tailing.

## Tearing Down: `rbt cloud down`

`rbt cloud down` retires a revision (and, with the right flags,
the whole application). Use it when an app is no longer needed
or to roll back a bad revision; for routine updates, just run
`rbt cloud up` again — it creates a new revision and rolls
forward.

## Auth Implications

Before deploying to Reboot Cloud, every externally reachable
Servicer method needs an authorizer — calls without one are
**denied** (`PermissionDenied`) under `rbt cloud up`, exactly
like under `rbt serve`. (Under `rbt dev run` they're allowed with
a 60-second warning, so the gap only shows up on first deploy.)
See [`servicer-authorizer.md`](servicer-authorizer.md),
[`auth-allow-if.md`](auth-allow-if.md), and the surrounding
`auth-*` references for the predicate machinery.
