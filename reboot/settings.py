import enum

# The settings below must match their equivalents, if applicable, in:
# * reboot/settings.h
# * <possibly other languages by the time you read this>

# Name of the transaction that a state type with a state machine has
# to take the next transition of the state machine. It is an internal
# method: one of no RPC, so it cannot be called. Must be the same as
# `RUN_STATE_MACHINE_METHOD` in `reboot/templates/reboot.py.j2`.
RUN_STATE_MACHINE_METHOD = "__RunStateMachine__"

# Name of the workflow that a state type with a state machine has to
# run the method of an active `until` until it returns an event. It is
# an internal method too. Must be the same as
# `RUN_STATE_MACHINE_UNTIL_METHOD` in `reboot/templates/reboot.py.j2`.
RUN_STATE_MACHINE_UNTIL_METHOD = "__RunStateMachineUntil__"

# gRPC max message size to transmit large state data.
MAX_DATABASE_GRPC_MESSAGE_LENGTH_BYTES = 100 * 1024 * 1024

# Envoy per-connection buffer limit for both listeners and clusters.
# Must be at least as large as `MAX_DATABASE_GRPC_MESSAGE_LENGTH_BYTES`
# so that large chunks of data (probably for state) transfers will not
# degrade performance by triggering backpressure too early.
# See: https://github.com/reboot-dev/mono/issues/3944.
ENVOY_PER_CONNECTION_BUFFER_LIMIT_BYTES = 100 * 1024 * 1024

# grpc.keepalive_time_ms: The period (in milliseconds) after which a
#     keepalive ping is sent on the transport.
#
# Chosen to match the interval at which we heartbeat from browsers (see
# `setInterval(sendHeartbeat, ...)` in `reboot/react/index.tsx`.
GRPC_KEEPALIVE_TIME_MS = 5000

# grpc.keepalive_timeout_ms: The amount of time (in milliseconds) the
#     sender of the keepalive ping waits for an acknowledgement. If it
#     does not receive an acknowledgement within this time, it will
#     close the connection.
GRPC_KEEPALIVE_TIMEOUT_MS = 2500

# grpc.http2.ping_timeout_ms: An undocumented variant of the above; if
#     this isn't set to the same value as the above, that setting doesn't
#     work!?
GRPC_HTTP2_PING_TIMEOUT_MS = GRPC_KEEPALIVE_TIMEOUT_MS

# grpc.http2.min_ping_interval_without_data_ms: Minimum allowed time (in
#     milliseconds) between a server receiving successive ping frames
#     without sending any data/header frame.
#
# This server-side setting should be significantly lower than the
# client-side's `grpc.keepalive_time_ms` - if the client sends pings
# more often than the server is willing to accept, the server will close
# the connection with a "Too many pings" (ENHANCE_YOUR_CALM) message,
# which is the opposite of what we're trying to achieve!
GRPC_HTTP2_MIN_PING_INTERVAL_WITHOUT_DATA_MS = 1000
assert GRPC_HTTP2_MIN_PING_INTERVAL_WITHOUT_DATA_MS < GRPC_KEEPALIVE_TIME_MS

# grpc.http2.max_pings_without_data: How many pings can the client send
#     before needing to send a data/header frame.
#
# The gRPC authors write that this "should ideally" not be set, so we
# turn it off; see:
#   https://github.com/grpc/grpc/blob/master/doc/keepalive.md
GRPC_HTTP2_MAX_PINGS_WITHOUT_DATA = 0

# grpc.keepalive_permit_without_calls: If set to 1 (0 : false; 1 :
#     true), allows keepalive pings to be sent even if there are no
#     calls in flight.
#
# On the server we permit this (for forwards compatibility), but on the
# client we don't set this (since we don't currently have a use case
# that warrants the extra traffic).
GRPC_KEEPALIVE_PERMIT_WITHOUT_CALLS_ON_SERVER = True
GRPC_KEEPALIVE_PERMIT_WITHOUT_CALLS_ON_CLIENT = False

GRPC_SERVER_OPTIONS: list[tuple[str, int]] = [
    # Since we've not had use cases to motivate otherwise, we leave
    # `grpc.keepalive_time_ms` and `grpc.keepalive_timeout_ms` on their
    # defaults - enabled, but infrequent. See:
    #   https://github.com/grpc/grpc/blob/master/doc/keepalive.md#defaults-values
    (
        "grpc.http2.min_ping_interval_without_data_ms",
        GRPC_HTTP2_MIN_PING_INTERVAL_WITHOUT_DATA_MS
    ),
    ("grpc.http2.max_pings_without_data", GRPC_HTTP2_MAX_PINGS_WITHOUT_DATA),
    (
        "grpc.keepalive_permit_without_calls",
        GRPC_KEEPALIVE_PERMIT_WITHOUT_CALLS_ON_SERVER
    ),
]
GRPC_CLIENT_OPTIONS: list[tuple[str, int]] = [
    # Do keepalive pings from gRPC clients (surprisingly not the
    # default!), so that we detect when a connection fails while we're
    # waiting for a reply. See:
    #   https://github.com/reboot-dev/mono/issues/4548
    ("grpc.keepalive_time_ms", GRPC_KEEPALIVE_TIME_MS),
    ("grpc.keepalive_timeout_ms", GRPC_KEEPALIVE_TIMEOUT_MS),
    ("grpc.http2.ping_timeout_ms", GRPC_HTTP2_PING_TIMEOUT_MS),
    ("grpc.http2.max_pings_without_data", GRPC_HTTP2_MAX_PINGS_WITHOUT_DATA),
    (
        "grpc.keepalive_permit_without_calls",
        GRPC_KEEPALIVE_PERMIT_WITHOUT_CALLS_ON_CLIENT
    ),
]

DOCS_BASE_URL = "https://docs.reboot.dev"

# The path to the directory where Reboot state is stored.
REBOOT_STATE_DIRECTORY = '/var/run/reboot/state'

# The name of the admin secret that is used to authenticate admin requests,
# e.g., for inspect.
ADMIN_SECRET_NAME = 'rbt-admin-secret'

# The name of the environment variable used by the `rbt cloud` CLI
# subcommands as the fallback for the `--api-key` flag.
ENVVAR_REBOOT_CLOUD_API_KEY = 'REBOOT_CLOUD_API_KEY'

# Set (to any non-empty value) to disable the `rbt` CLI's check for
# newer Reboot releases on PyPI. The check is also disabled when the
# `CI` environment variable is set.
ENVVAR_REBOOT_NO_VERSION_CHECK = 'REBOOT_NO_VERSION_CHECK'

# Set by the `rbt` CLI (to its own version) on the environment of any
# application it runs. The application's `reboot` library refuses to
# start when its own version differs, since the CLI and library are
# released in lockstep and must match exactly. Absent when the
# application is run without `rbt` (e.g. under `pytest`), in which
# case there is no expectation to enforce.
ENVVAR_REBOOT_EXPECTED_VERSION = 'REBOOT_EXPECTED_VERSION'

# The names of environment variables that are only present when
# running in specific modes, e.g., `rbt dev` or `rbt serve`.
ENVVAR_RBT_DEV = 'RBT_DEV'
ENVVAR_RBT_SERVE = 'RBT_SERVE'
# When 'true', the application is running inside a test — a
# permissive, local-development-like environment.
ENVVAR_REBOOT_IN_TEST = 'REBOOT_IN_TEST'
ENVVAR_RBT_NAME = 'RBT_NAME'
ENVVAR_RBT_EFFECT_VALIDATION = 'RBT_EFFECT_VALIDATION'
# When set to 'true', effect validation also runs for "trusted" Reboot
# library servicers (those with the `trusted_effects` state option), which
# otherwise skip their effect-validation re-runs. Set for all of Reboot's
# own tests via `.bazelrc`. See
# https://github.com/reboot-dev/mono/issues/4499.
ENVVAR_RBT_VALIDATE_TRUSTED_EFFECTS = 'RBT_VALIDATE_TRUSTED_EFFECTS'
ENVVAR_RBT_STATE_DIRECTORY = 'RBT_STATE_DIRECTORY'
ENVVAR_RBT_NODEJS = 'RBT_NODEJS'
ENVVAR_RBT_SERVERS = 'RBT_SERVERS'

# URL of the frontend's dev server (e.g., Vite at
# "http://localhost:5173"), which Envoy proxies "/__/frontend/**" to
# (`rbt dev run --frontend-url`), and whose origin, since a browser may
# open the web app there too, is trusted as a browser origin.
ENVVAR_RBT_FRONTEND_URL = 'RBT_FRONTEND_URL'
# "true" when the application's MCP Apps are served from that dev
# server (`rbt dev run --mcp-app`); their builds are served from
# `RBT_MCP_APP_DIST_PATH` instead.
ENVVAR_RBT_MCP_APP = 'RBT_MCP_APP'
# "true" when the application's web app is served from that dev server
# (`rbt dev run --web-app`): Envoy sends `/`, and every path the
# application doesn't answer, to it. Its build is served from
# `RBT_WEB_APP_DIST_PATH` instead.
ENVVAR_RBT_WEB_APP = 'RBT_WEB_APP'
# Project-relative directory holding the built MCP Apps, e.g.
# "frontend/dist/mcp", one directory per `UI(path=...)`, served under
# "/__/frontend/mcp/".
ENVVAR_RBT_MCP_APP_DIST_PATH = 'RBT_MCP_APP_DIST_PATH'
# Project-relative directory holding the built web app, e.g.
# "frontend/dist/web", served at "/".
ENVVAR_RBT_WEB_APP_DIST_PATH = 'RBT_WEB_APP_DIST_PATH'
# The name to register with the portless proxy once the application is
# serving (see `reboot.portless`), so that it is served as
# `https://<RBT_PORTLESS_NAME>.localhost`: the `--application-name`
# under `rbt dev run --portless`, and `dashboard-<application-name>`
# for `rbt dashboard --portless`. Unset when not under portless.
ENVVAR_RBT_PORTLESS_NAME = 'RBT_PORTLESS_NAME'
# The public URL this application is reachable at through a tunnel
# (e.g., "https://<name>.trycloudflare.com"), which the setup wizard
# shows and verifies instead of asking ngrok or cloudflared for one
# (`rbt dev run --tunnel-url`).
ENVVAR_RBT_TUNNEL_URL = 'RBT_TUNNEL_URL'

# Environment variable indicating that `rbt` is being invoked from
# Node.js.
ENVVAR_RBT_FROM_NODEJS = 'RBT_FROM_NODEJS'

# Known exit codes for an Application running under `rbt`.
RBT_APPLICATION_EXIT_CODE_BACKWARDS_INCOMPATIBILITY = 13

# The names of environment variables that are only present when configuring a
# local Envoy.
ENVVAR_REBOOT_LOCAL_ENVOY = 'REBOOT_LOCAL_ENVOY'
ENVVAR_REBOOT_LOCAL_ENVOY_PORT = 'REBOOT_LOCAL_ENVOY_PORT'

# Reboot-managed cryptographic root keys. A comma-separated list of
# `vN:key` entries (e.g., `v2:...,v1:...`); the highest version is
# "active" and older entries are retained so keys derived from them
# can still be used (and re-derived forward) during a
# rotation. Provisioned per-application by Reboot: a random value in
# `rbt dev` and created-once in production. Libraries HKDF-derive
# their own purpose-specific keys from these roots (see
# `reboot.crypto.root_keys`); e.g., the `reboot.std.ciphertext`
# library derives a key-encryption key and the MCP OAuth server
# derives its JWT signing key.
ENVVAR_REBOOT_CRYPTO_ROOT_KEYS = 'REBOOT_CRYPTO_ROOT_KEYS'

# Legacy predecessor of `ENVVAR_REBOOT_CRYPTO_ROOT_KEYS`. No current
# Reboot code reads it, but old application images do an unconditional
# fail-fast check for it on startup. The runtime keeps setting it (to the
# same per-application root-keys value) so those old apps still boot. Per
# application so any old app that did use the OAuth flow keeps a stable,
# high-entropy, non-shared signing secret rather than a guessable global
# one. Remove once all supported app versions read the root keys instead.
ENVVAR_REBOOT_OAUTH_SIGNING_SECRET = 'REBOOT_OAUTH_SIGNING_SECRET'

# The shared-secret used to authenticate admin requests.
ENVVAR_SECRET_REBOOT_ADMIN_TOKEN = 'SECRET_REBOOT_ADMIN_TOKEN'

# The admin credential sent to authenticate admin requests; an
# alternative to passing `--admin-credential` on the command line.
ENVVAR_REBOOT_ADMIN_CREDENTIAL = 'REBOOT_ADMIN_CREDENTIAL'

# The level of tracing to use. This is a Reboot-internal environment
# variable; it is not expected to be set by developers using Reboot.
ENVVAR_REBOOT_TRACE_LEVEL = 'REBOOT_TRACE_LEVEL'

# The name of an environment variable that indicates that we are
# running from within `node`. Not to be confused with
# `ENVVAR_RBT_NODEJS` which implies the `--nodejs` flag was set when
# using `rbt`.
ENVVAR_REBOOT_NODEJS = 'REBOOT_NODEJS'

# Name of an environment variable that indicates whether or not to use
# .js extensions in generated React files.
ENVVAR_REBOOT_REACT_EXTENSIONS = 'REBOOT_REACT_EXTENSIONS'

# Name of an environment variable that indicates whether or not to use
# .js extensions in generated web files.
ENVVAR_REBOOT_WEB_EXTENSIONS = 'REBOOT_WEB_EXTENSIONS'

# Name of an environment variable that indicates whether or not to use
# .js extensions in generated Node.js files.
ENVVAR_REBOOT_NODEJS_EXTENSIONS = 'REBOOT_NODEJS_EXTENSIONS'

# The name of an environment variable that's only present when running on
# Kubernetes.
ENVVAR_KUBERNETES_SERVICE_HOST = 'KUBERNETES_SERVICE_HOST'

# Where a server listens depends on where its connections come from:
# `EVERY_LOCAL_NETWORK_ADDRESS` when connections from other machines
# (or containers) are expected, `ONLY_LOCALHOST_NETWORK_ADDRESS` when
# only connections from this machine are expected.
#
# IMPORTANT: a gRPC server that asks for any port (port 0) and only
# expects connections from this machine MUST use
# `ONLY_LOCALHOST_NETWORK_ADDRESS`; do not switch it to
# `EVERY_LOCAL_NETWORK_ADDRESS`. On macOS, gRPC turns
# `EVERY_LOCAL_NETWORK_ADDRESS` (`0.0.0.0`) into a dual-stack IPv6
# socket, and XNU's IPv6 ephemeral-port allocator does not check ports
# that IPv4 sockets hold, so the server can be handed the port of,
# e.g., an orphaned Envoy, which then receives connections meant for
# the server. On `ONLY_LOCALHOST_NETWORK_ADDRESS` (`127.0.0.1`) the
# port comes from the IPv4 allocator, which does not hand out held
# ports. See https://github.com/reboot-dev/reboot/pull/234.
EVERY_LOCAL_NETWORK_ADDRESS = '0.0.0.0'
ONLY_LOCALHOST_NETWORK_ADDRESS = '127.0.0.1'

# Ports that Reboot is, by default, reachable on for gRPC and HTTP traffic
# from clients running outside the Reboot cluster. These are the ports that
# users will use in their configuration/code when they choose how to connect to
# a Reboot cluster.
#
# Note that these are defaults; some environments may override these settings.
# Furthermore, many environments may only have one of these ports exposed.
#
# The insecure port serves unencrypted traffic. The secure port serves traffic
# that uses TLS. The trusted port serves unencrypted traffic that we
# implicitly trust because of where it comes from (e.g., localhost).
DEFAULT_INSECURE_PORT = 9990
DEFAULT_SECURE_PORT = 9991
DEFAULT_TRUSTED_PORT = 9992

# Normally, application IDs are not very human-readable - they're hashes derived
# from a human-readable name. However, we choose a hardcoded human-readable ID
# here, for two reasons:
# 1. We want a human-readable endpoint for the Reboot Cloud; e.g.:
#      cloud.some-cluster.rbt.cloud
# 2. If we need to debug a Kubernetes cluster, we're likely to need to interact
#    with the cloud app. Giving it a human-readable ID makes that easier.
CLOUD_APPLICATION_ID = "cloud"
CLOUD_USER_ID = "cloud"
CLOUD_SPACE_NAME = "cloud"

# The length bounds of user inputs that will be encoded into headers. The
# values are chosen to be larger than any value we've observed in reasonable use
# cases, but small enough that the gRPC maximum metadata size (8 KiB, see [1])
# will not be exceeded.
#   [1]: https://grpc.io/docs/guides/metadata/#be-aware)
MIN_ACTOR_ID_LENGTH = 1
MAX_ACTOR_ID_LENGTH = 128
MAX_IDEMPOTENCY_KEY_LENGTH = 128
MAX_BEARER_TOKEN_LENGTH = 4096

# The suffix given to database state directories. This must continue to
# use the old "-sidecar" naming, to ensure backwards compatibility.
DATABASE_SUFFIX = "-sidecar"

# Local envoy specific environment variables that impact how it gets
# configured.
#
# Keep in sync with top-level `Dockerfile` and
# `reboot/containers/reboot-base/Dockerfile`.
ENVOY_VERSION = '1.38.4'
ENVOY_PROXY_IMAGE = f'envoyproxy/envoy:v{ENVOY_VERSION}'

ENVVAR_LOCAL_ENVOY_USE_TLS = 'REBOOT_LOCAL_ENVOY_USE_TLS'
ENVVAR_LOCAL_ENVOY_TLS_CERTIFICATE_PATH = 'REBOOT_LOCAL_ENVOY_TLS_CERTIFICATE_PATH'
ENVVAR_LOCAL_ENVOY_TLS_KEY_PATH = 'REBOOT_LOCAL_ENVOY_TLS_KEY_PATH'


class LocalEnvoyMode(enum.Enum):
    """The mode in which a local Envoy proxy runs: as a stand-alone
    `envoy` executable found on the `PATH`, or inside a Docker
    container."""
    EXECUTABLE = 'executable'
    DOCKER = 'docker'


# The name of the environment variable that a developer may set to a
# `LocalEnvoyMode` value ('executable' or 'docker') to explicitly pick
# the mode in which a local Envoy proxy will run.
ENVVAR_LOCAL_ENVOY_MODE = 'REBOOT_LOCAL_ENVOY_MODE'
ENVVAR_LOCAL_ENVOY_DEBUG = 'REBOOT_LOCAL_ENVOY_DEBUG'

# Whether or not signal manipulation is available.
ENVVAR_SIGNALS_AVAILABLE = 'REBOOT_SIGNALS_AVAILABLE'

# Args for launching a nodejs based server.
ENVVAR_NODEJS_SERVER = 'REBOOT_NODEJS_SERVER'
ENVVAR_NODEJS_SERVER_BASE64_ARGS = 'REBOOT_NODEJS_SERVER_BASE64_ARGS'

# Args for launching a Python based server.
ENVVAR_PYTHON_SERVER = 'REBOOT_PYTHON_SERVER'
ENVVAR_PYTHON_SERVER_BASE64_ARGS = 'REBOOT_PYTHON_SERVER_BASE64_ARGS'

# Environment variables that are only set when running in the Reboot
# Cloud.
ENVVAR_REBOOT_CLOUD_VERSION = 'REBOOT_CLOUD_VERSION'
ENVVAR_REBOOT_CLOUD_DATABASE_ADDRESS = 'REBOOT_CLOUD_DATABASE_ADDRESS'

# Environment variable that indicates that we are running `bazel test`, which
# should be set by the test runner. We rely on this to determine whether or not
# to print stack traces for Node.js errors.
ENVVAR_BAZEL_TEST = 'REBOOT_BAZEL_TEST'

# An environment variable to force the use of a TTY.
# Specific for running 'rbt dev run' in a bazel test.
ENVVAR_REBOOT_USE_TTY = 'REBOOT_USE_TTY'

# How long, in milliseconds, a transaction waits on a state owned by
# an older transaction before it presumes a deadlock and aborts with
# `TransactionShouldRetry` so that the older one can proceed.
# Waits shorter than this never abort anything; a deadlock lasts at
# most this long. Unset means the default in
# `reboot.aio.state_managers`.
ENVVAR_REBOOT_TRANSACTION_DEADLOCK_GRACE_MS = 'REBOOT_TRANSACTION_DEADLOCK_GRACE_MS'

# An environment variable to enable event loop lag monitoring.
# Turned off by default, if set we will print warnings about event loop lag.
ENVVAR_REBOOT_ENABLE_EVENT_LOOP_LAG_MONITORING = 'REBOOT_ENABLE_EVENT_LOOP_LAG_MONITORING'

# An environment variable to enable the event loop blocked watchdog,
# which detects when the event loop is completely blocked by a
# synchronous call and logs a warning in real time.
# Turned off by default for `Application.run`, which is used in
# `rbt dev run`, but turned on for `rbt.up` in tests.
# We could run each server in a separate thread with its own event loop
# to isolate them from the main event loop and avoid any blocking
# issues. But unfortunately gRPC has a bug in that architecture right now.
# See https://github.com/grpc/grpc/pull/41483.
# We could revisit that approach once that bug is fixed and we upgrade
# gRPC library.
ENVVAR_REBOOT_ENABLE_EVENT_LOOP_BLOCKED_WATCHDOG = 'REBOOT_ENABLE_EVENT_LOOP_BLOCKED_WATCHDOG'

# When set to a float (in seconds), enables asyncio debug mode on the
# event loop and sets `loop.slow_callback_duration` to this value,
# causing asyncio to log a warning (with the offending callback's
# source location) whenever a single callback hogs the loop for longer
# than this. Useful for tracking down coroutines that block the loop
# (CPU-bound work, sync I/O, GC pauses, etc.). Adds non-trivial
# overhead, so leave unset in normal operation.
ENVVAR_REBOOT_ASYNCIO_SLOW_CALLBACK_DURATION_SECONDS = 'REBOOT_ASYNCIO_SLOW_CALLBACK_DURATION_SECONDS'

# When set to "true" (case-insensitive), calls `gc.disable()` when
# starting a server to turn off CPython's cyclic garbage collector.
# Reference counting still frees most objects normally; only cycle
# collection is suppressed. This is a **diagnostic-only** setting:
# memory will grow over time as cyclic garbage accumulates with no
# collection. Use it to A/B test whether GC pauses are responsible for
# observed event-loop stalls — if a stall vanishes when this is set,
# the stall was a GC pause. Never enable in production.
ENVVAR_REBOOT_DISABLE_CYCLIC_GC = 'REBOOT_DISABLE_CYCLIC_GC'

# When set to a path, launches `py-spy record` as a subprocess when
# starting a server, targeting the server PID, and writes a flame
# graph to the specified path. py-spy is a sampling profiler that runs
# out-of-process via `ptrace`; it does not significantly perturb the
# running process. Requires py-spy to be installed and ptrace
# permissions on the host (`CAP_SYS_PTRACE`, root, or
# `kernel.yama.ptrace_scope=0`). Diagnostic only.
ENVVAR_REBOOT_PY_SPY_OUTPUT = 'REBOOT_PY_SPY_OUTPUT'

# When `REBOOT_PY_SPY_OUTPUT` is set, controls how long py-spy records
# for, in seconds. Default 60.
ENVVAR_REBOOT_PY_SPY_DURATION_SECONDS = 'REBOOT_PY_SPY_DURATION_SECONDS'

# When `REBOOT_PY_SPY_OUTPUT` is set, controls the py-spy sampling
# rate in Hz. Default 100. Higher rates (e.g., 1000) catch finer
# detail at the cost of slightly more sampling overhead.
ENVVAR_REBOOT_PY_SPY_RATE = 'REBOOT_PY_SPY_RATE'

REBOOT_DISCORD_URL = 'https://discord.gg/cRbdcS94Nr'
REBOOT_GITHUB_ISSUES_URL = 'https://github.com/reboot-dev/reboot/issues'

# State type name that triggers auto-construction per
# authenticated user.
AUTO_CONSTRUCT_STATE_TYPE = "User"

# Constructor method name for auto-constructed state types.
AUTO_CONSTRUCT_METHOD = "create"  # As used in Python.
AUTO_CONSTRUCT_PROTO_METHOD = "Create"  # As used in protobuf.

# Name of the claims-delivery method the framework injects on
# auto-constructed state types: a transaction through which the
# framework delivers the user's verified identity claims (see the
# generated `set_claims` servicer method). The proto-level name is a
# wire contract: the cloud controller validates every deployed
# application's descriptors for backwards compatibility on upgrade and
# rejects a deleted (renamed) method, and replicas of different
# versions exchange RPCs by this name during rolling deploys.
SET_CLAIMS_METHOD = "set_claims"  # As used in Python.
SET_CLAIMS_PROTO_METHOD = "SetClaims"  # As used in protobuf.
