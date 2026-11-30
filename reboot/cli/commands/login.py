"""`rbt login`: signs a person in to a Reboot Cloud and keeps the
sign-in.

Signing in is the OAuth authorization code grant with PKCE, as a
public client registered on the spot.
"""

import aiohttp
import argparse
import asyncio
import secrets
import time
import webbrowser
from aiohttp import web
from reboot.aio.auth.oauth_client import (
    OAuthClient,
    OAuthClientError,
    discover,
    register,
)
from reboot.aio.auth.oauth_server import CODE_PAGE_PATH
from reboot.aio.auth.pkce import pkce_pair
from reboot.cli.common import credentials, terminal
from reboot.cli.common.credentials import DEFAULT_REBOOT_CLOUD_URL, Credentials
from reboot.cli.common.rc import ArgumentParser
from typing import Awaitable, Callable, Optional

# How long to wait for the person to finish signing in.
_SIGN_IN_TIMEOUT_SECONDS = 10 * 60


def login_subcommands() -> list[str]:
    return ['login']


def register_login(parser: ArgumentParser) -> None:
    parser.subcommand('login').add_argument(
        '--cloud-url',
        type=str,
        help="the URL of the Reboot Cloud to sign in to",
        default=DEFAULT_REBOOT_CLOUD_URL,
        non_empty_string=True,
    )
    parser.subcommand('login').add_argument(
        '--no-browser',
        type=bool,
        default=False,
        help=(
            "don't open a browser: print the sign-in URL to open on "
            "another machine, and ask for the code that the page shows "
            "after signing in (for a remote workstation, whose browser "
            "is on another machine)"
        ),
    )


async def handle_login_subcommand(
    args: argparse.Namespace,
) -> Optional[int]:
    if args.subcommand != 'login':
        return None
    if args.no_browser:
        await login_with_pasted_code(cloud_url=args.cloud_url)
        return 0
    await login_with_browser(cloud_url=args.cloud_url)
    return 0


class _SignInError(Exception):
    """The person's part of a sign-in did not produce an authorization
    code."""


class _Loopback:
    """The redirect URI of a sign-in in a browser on this machine: an
    HTTP server on a loopback port that receives the authorization
    code."""

    def __init__(self) -> None:
        # The `code` and `state` the browser brought back.
        self._redirect: asyncio.Future[tuple[
            str, str]] = (asyncio.get_running_loop().create_future())
        self._runner: Optional[web.AppRunner] = None
        self.redirect_uri = ""

    async def __aenter__(self) -> "_Loopback":
        app = web.Application()
        app.router.add_get("/callback", self._callback)
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        # Port 0 has the operating system pick a free port.
        site = web.TCPSite(self._runner, "127.0.0.1", 0)
        await site.start()
        port = self._runner.addresses[0][1]
        self.redirect_uri = f"http://127.0.0.1:{port}/callback"
        return self

    async def __aexit__(self, *exception: object) -> None:
        assert self._runner is not None
        await self._runner.cleanup()

    async def code(self, state: str) -> str:
        """The authorization code the browser brings back. Raises
        `_SignInError` when it comes back with a `state` other than
        `state`: the redirect then belongs to a sign-in this `rbt` did
        not start."""
        code, returned_state = await self._redirect
        if returned_state != state:
            raise _SignInError(
                "the sign-in that came back is not the one that was "
                "started; try again"
            )
        return code

    async def _callback(self, request: web.Request) -> web.Response:
        code = request.query.get("code")
        if code is None:
            error = request.query.get("error", "unknown error")
            if not self._redirect.done():
                description = request.query.get("error_description")
                self._redirect.set_exception(
                    _SignInError(
                        f"{error}: {description}" if description else error
                    )
                )
            return web.Response(
                text=f"Sign-in failed ({error}). You can close this tab.",
                content_type="text/plain",
            )
        if not self._redirect.done():
            self._redirect.set_result((code, request.query.get("state", "")))
        return web.Response(
            text="You're signed in to Reboot. You can close this tab.",
            content_type="text/plain",
        )


async def _sign_in(
    *,
    cloud_url: str,
    redirect_uri: str,
    show_sign_in_url: Callable[[str], None],
    wait_for_code: Callable[[str], Awaitable[str]],
) -> Credentials:
    """Sign in to the Cloud at `cloud_url` and keep the sign-in.

    `redirect_uri` is where the Cloud sends the authorization code.
    `show_sign_in_url` is given the URL the person signs in at, and
    puts it in front of them. `wait_for_code` is given the `state`
    sent along with the sign-in and returns the authorization code
    once the person has signed in, or raises `_SignInError`.
    """
    cloud_url = cloud_url.rstrip('/')
    try:
        metadata = await discover(cloud_url)
    except OAuthClientError as e:
        terminal.fail(
            f"Could not reach the Reboot Cloud at `{cloud_url}`: {e}"
        )
    if metadata.registration_endpoint is None:
        terminal.fail(
            f"The Reboot Cloud at `{cloud_url}` does not register clients, "
            "so `rbt` cannot sign in to it."
        )
    try:
        client_id = await register(
            metadata.registration_endpoint,
            redirect_uris=[redirect_uri],
            client_name="rbt",
        )
    except OAuthClientError as e:
        terminal.fail(
            f"The Reboot Cloud did not register `rbt` as a client: {e}"
        )
    client = OAuthClient(
        authorization_endpoint=metadata.authorization_endpoint,
        token_endpoint=metadata.token_endpoint,
        client_id=client_id,
    )
    verifier, challenge = pkce_pair()
    state = secrets.token_urlsafe(16)
    show_sign_in_url(
        client.authorization_url(
            redirect_uri=redirect_uri,
            state=state,
            code_challenge=challenge,
        )
    )
    try:
        code = await asyncio.wait_for(
            wait_for_code(state), _SIGN_IN_TIMEOUT_SECONDS
        )
    except asyncio.TimeoutError:
        terminal.fail("Timed out waiting for the sign-in to finish.")
    except _SignInError as e:
        terminal.fail(f"The sign-in was not completed: {e}")
    try:
        tokens = await client.exchange_code(
            code=code,
            redirect_uri=redirect_uri,
            code_verifier=verifier,
        )
    except OAuthClientError as e:
        terminal.fail(f"The Reboot Cloud did not accept the sign-in: {e}")
    signed_in = Credentials(
        user_id=await _whoami(cloud_url, str(tokens['access_token'])),
        access_token=str(tokens['access_token']),
        refresh_token=str(tokens['refresh_token']),
        expires_at=int(time.time()) + int(tokens.get('expires_in', 0)),
        client_id=client_id,
    )
    credentials.save(cloud_url, signed_in)
    terminal.info(
        f"Signed in to `{cloud_url}` as `{signed_in.user_id}`. Your sign-in "
        f"is kept in `{credentials.credentials_path()}`."
    )
    return signed_in


async def login_with_browser(
    *,
    cloud_url: str,
    open_browser: Callable[[str], object] = webbrowser.open,
) -> Credentials:
    """Sign in to the Cloud at `cloud_url` in a browser on this
    machine, which `open_browser` opens at the sign-in URL, and keep
    the sign-in. The Cloud sends the authorization code back to a
    loopback port."""
    async with _Loopback() as loopback:

        def open_sign_in_url(url: str) -> None:
            terminal.info(
                "Opening your browser to sign in to Reboot. If it does "
                f"not open, go to:\n\n  {url}\n"
            )
            open_browser(url)

        return await _sign_in(
            cloud_url=cloud_url,
            redirect_uri=loopback.redirect_uri,
            show_sign_in_url=open_sign_in_url,
            wait_for_code=loopback.code,
        )


async def _read_line(prompt: str) -> str:
    """`input(prompt)`, off the event loop."""
    return await asyncio.get_running_loop().run_in_executor(
        None, input, prompt
    )


async def login_with_pasted_code(
    *,
    cloud_url: str,
    read_line: Callable[[str], Awaitable[str]] = _read_line,
) -> Credentials:
    """Sign in to the Cloud at `cloud_url` in a browser on another
    machine, and keep the sign-in. The Cloud sends the authorization
    code to its own page at `CODE_PAGE_PATH`, which shows it to the
    person, who pastes it at the prompt `read_line` puts up."""

    def print_sign_in_url(url: str) -> None:
        terminal.info(
            "Open this URL in a browser, sign in, and paste the code it "
            f"shows you here:\n\n  {url}\n"
        )

    async def wait_for_code(state: str) -> str:
        # The code reaches `rbt` by hand, not by a redirect, so no
        # `state` comes back with it. PKCE still ties the code to
        # this sign-in: only the verifier `rbt` holds exchanges it.
        while True:
            code = (await read_line("Code: ")).strip()
            if code:
                return code

    return await _sign_in(
        cloud_url=cloud_url,
        redirect_uri=f"{cloud_url.rstrip('/')}{CODE_PAGE_PATH}",
        show_sign_in_url=print_sign_in_url,
        wait_for_code=wait_for_code,
    )


async def _whoami(cloud_url: str, access_token: str) -> str:
    """The id of the user `access_token` is for, per the Cloud's
    `/__/oauth/whoami`."""
    async with aiohttp.ClientSession() as session:
        async with session.get(
            f"{cloud_url}/__/oauth/whoami",
            headers={"Authorization": f"Bearer {access_token}"},
        ) as response:
            body = await response.json(content_type=None)
    user_id = body.get("user_id") if isinstance(body, dict) else None
    if not isinstance(user_id, str) or not user_id:
        terminal.fail(
            "The Reboot Cloud signed you in but did not say who you are; "
            "please report this bug to the maintainers."
        )
    return user_id
