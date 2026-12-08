# The `rbt` CLI

`rbt` is Reboot's command line tool. It ships with the Reboot library
rather than being installed separately — see
[Develop locally](/develop_locally#the-rbt-cli) for how to run it in
Python and Node.js projects.

Every command reads its flags from an
[`.rbtrc`](/develop_locally#rbtrc-and-flags) file, so you rarely type
more than the command itself.

## Commands

| Command | What it does |
| --- | --- |
| `rbt generate` | Generate server, client, and React code from your API definitions. |
| `rbt dev run` | Run your application for development, regenerating code and restarting on change. |
| `rbt dev expunge` | Delete the state a named development application has persisted. |
| `rbt dashboard` | Serve the developer dashboard, which watches your API directory and your [feature files](/features) as you write them, and open it in your browser. Also serves it as an MCP App at `/mcp`, for an MCP host such as Claude or ChatGPT to show through a tunnel you start yourself (see [The dashboard in Claude or ChatGPT](/develop_locally#the-dashboard-in-claude-or-chatgpt)). Needs the `reboot[dev]` extra installed. `--portless` serves it as `https://dashboard-<app>.localhost` (see [Named local URLs](/develop_locally#named-local-urls-with---portless)). |
| `rbt inspect type list` | List the state types a running application serves. |
| `rbt inspect state list` | List the state IDs of one type. |
| `rbt inspect state get` | Print one instance's state as JSON. |
| `rbt task list` / `rbt task cancel` | List and cancel an application's [tasks](/tasks). |
| `rbt export` / `rbt import` | Export application data to, or import it from, JSON-lines files. |
| `rbt serve run` | Run your application in production on [your own infrastructure](/deploy_on_your_own). |
| `rbt login` / `rbt logout` | [Sign in to, or out of, Reboot Cloud](#sign-in-to-reboot-cloud), for the `rbt cloud` commands. |
| `rbt cloud up` / `rbt cloud down` | Deploy to, or terminate on, [Reboot Cloud](/deploy_on_reboot_cloud). Requires the `reboot-cloud` package. |
| `rbt cloud logs` | Stream a deployed application's logs. |
| `rbt cloud secret set` / `list` / `delete` | Manage a deployed application's [secrets](/secrets). |

Add `--help` to any of them for the full flag list.

:::tip Inspecting state
`rbt inspect` works against a local `rbt dev run` backend and against
a deployed Reboot Cloud application (via `--application-url` and
`--admin-credential`). During local development there is also a web
view at
[http://localhost:9991/__/inspect](http://localhost:9991/__/inspect).
:::

## Sign in to Reboot Cloud

`rbt login` signs you in to [Reboot Cloud](/deploy_on_reboot_cloud)
and keeps the sign-in on your machine, where the `rbt cloud` commands
use it in place of an API key. `rbt logout` ends it.

```bash
rbt login
```

This opens your browser at Reboot Cloud's sign-in page. Approve `rbt`
and sign in, and the browser hands the result back to `rbt` on a local
port. There is nothing to copy or paste.

### Signing in from a remote machine

On a machine whose browser is somewhere else, such as a workstation
you reach over SSH, the browser can't hand the result back to `rbt`.
Use `--no-browser`:

```bash
rbt login --no-browser
```

`rbt` prints a URL. Open it in any browser, sign in, and Reboot Cloud
shows you a code; paste that code at `rbt`'s `Code:` prompt. The code
only works for the `rbt` that printed the URL, so don't open a sign-in
URL, or paste a code, that someone else sent you.

### Where the sign-in is kept

The sign-in is kept in `~/.config/reboot/credentials.json` (under
`$XDG_CONFIG_HOME` if you have set it), in a file only you can read,
with one entry per Reboot Cloud URL. Treat the file like a password:
anyone who has a copy of it is signed in as you.

### Signing out

```bash
rbt logout
```

`rbt logout` removes the sign-in from your machine and asks Reboot
Cloud to revoke it, so that a copy of the file stops working too. If
Reboot Cloud can't revoke it, `rbt logout` still removes it and tells
you that its tokens may keep working until they expire.

Both commands take `--cloud-url` to name a Reboot Cloud other than the
default.

:::note
On a machine that nobody signs in on, such as a CI runner, give
`rbt cloud` commands an
[API key](/deploy_on_reboot_cloud#create-an-api-key) instead. An
API key takes precedence over a sign-in when both are present.
:::

## Bring your own certificate with `rbt dev run`
By default `rbt dev run` backends use plain HTTP, not HTTPS. That is
convenient, but browsers only use HTTP/2 over TLS, and without HTTP/2
two limits apply. Every reactive reader holds its own WebSocket, and
browsers allow only around 200 open WebSockets per page (255 in
Chrome); beyond that, new ones fail and the Reboot client logs a
warning. Other calls share a handful of HTTP/1.1 connections per
host, so many outstanding calls queue behind each other, which the
client also warns about. Over HTTPS the browser multiplexes all of
them over one HTTP/2 connection. To enable HTTPS you must provide
your own TLS certificate when running `rbt dev run`.

### Generating a Certificate with [mkcert](https://github.com/FiloSottile/mkcert)

You can use `mkcert` to issue a certificate. Follow these steps:

* Install `mkcert`: Refer to the instructions in the [`mkcert README`](https://github.com/FiloSottile/mkcert/blob/master/README.md) for installation.
* Install the root certificate: Run the following command: `mkcert -install`.
* Issue a certificate: `mkcert localhost`.

:::note
Running `mkcert <domain>` will issue a certificate for the specified domain. For
local development, it is recommended to include `localhost` in the certificate's
Subject Alternative Names. If you use a custom domain, ensure it points to
`127.0.0.1` in your `/etc/hosts` file for `rbt dev run` to work.
:::

### Configuring `rbt dev run` with the Certificate

Once the certificate is issued, configure `rbt dev run` with the following flags:

* `--tls-certificate=<path>` - The path to the certificate file (e.g. `localhost.pem`).
* `--tls-key=<path>` - The path to the key file (e.g. `localhost-key.pem`).
* `--tls-root-certificate=<path>` - The path to the root certificate file (e.g. `rootCA.pem`).
  To locate the root certificate, use: `mkcert -CAROOT`.

### Updating Reboot React Endpoint

:::note
Make sure to update the [`RebootClientProvider's
url`](https://github.com/reboot-dev/reboot-hello/blob/main/web/src/index.tsx#L16)
to use HTTPS when using a custom certificate.
:::

This setup ensures secure local development with custom certificates and enables
compatibility with `rbt dev run`.
