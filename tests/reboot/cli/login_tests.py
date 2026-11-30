import asyncio
import httpx
import os
import re
import tempfile
import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.auth.oauth_server import CODE_PAGE_PATH
from reboot.aio.tests import OAuthProviderForTest, Reboot
from reboot.cli.commands.login import (
    login_with_browser,
    login_with_pasted_code,
)
from reboot.cli.common import credentials
from tests.reboot.aio.auth import oauth_test_helpers
from typing import Awaitable, Callable
from unittest import mock
from urllib.parse import parse_qs, urlencode, urlparse


def _opens(
    visit: Callable[[str], Awaitable[str]],
) -> Callable[[str], None]:
    """An `open_browser` whose browser gets the URL `visit` returns
    for the sign-in URL it was opened at."""
    # Holds each browser's task, which would otherwise be garbage
    # collected before it has run.
    tasks: list[asyncio.Task] = []

    def open_browser(url: str) -> None:

        async def get() -> None:
            async with httpx.AsyncClient() as browser:
                await browser.get(await visit(url))

        tasks.append(asyncio.get_running_loop().create_task(get()))

    return open_browser


class LoginTest(unittest.IsolatedAsyncioTestCase):
    """`rbt login` against an application standing in for the
    Cloud."""

    async def asyncSetUp(self) -> None:
        self.config_home = tempfile.TemporaryDirectory()
        self.addCleanup(self.config_home.cleanup)
        os.environ["XDG_CONFIG_HOME"] = self.config_home.name
        self.rbt = Reboot()
        await self.rbt.start()
        self.addAsyncCleanup(self.rbt.stop)
        await self.rbt.up(
            Application(
                oauth=OAuth(
                    provider=OAuthProviderForTest(Development()),
                    allowed_origins=[],
                ),
            ),
            local_envoy=True,
        )
        self.cloud_url = self.rbt.http_localhost_url('')

    async def test_browser_sign_in_is_kept(self):
        signed_in = await login_with_browser(
            cloud_url=self.cloud_url,
            open_browser=_opens(oauth_test_helpers.pick_identity),
        )
        self.assertTrue(signed_in.user_id)
        self.assertFalse(signed_in.expired)
        self.assertEqual(credentials.load(self.cloud_url), signed_in)
        # The access token is good at the Cloud.
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.cloud_url}/__/oauth/whoami",
                headers={"Authorization": f"Bearer {signed_in.access_token}"},
            )
        self.assertEqual(response.json()["user_id"], signed_in.user_id)

    async def test_redirect_of_another_sign_in_is_refused(self):

        async def with_another_state(url: str) -> str:
            location = urlparse(await oauth_test_helpers.pick_identity(url))
            query = parse_qs(location.query)
            return location._replace(
                query=urlencode(
                    {
                        "code": query["code"][0],
                        "state": "of-another-sign-in",
                    }
                )
            ).geturl()

        with self.assertRaises(SystemExit):
            await login_with_browser(
                cloud_url=self.cloud_url,
                open_browser=_opens(with_another_state),
            )
        self.assertIsNone(credentials.load(self.cloud_url))

    async def test_refused_sign_in_is_not_kept(self):

        async def refused(url: str) -> str:
            redirect_uri = parse_qs(urlparse(url).query)["redirect_uri"][0]
            return f"{redirect_uri}?error=access_denied"

        with self.assertRaises(SystemExit):
            await login_with_browser(
                cloud_url=self.cloud_url,
                open_browser=_opens(refused),
            )
        self.assertIsNone(credentials.load(self.cloud_url))

    async def test_pasted_code_sign_in_is_kept(self):
        with mock.patch("reboot.cli.common.terminal.info") as info:

            async def read_line(prompt: str) -> str:
                # The person opens the URL `rbt` printed, signs in,
                # and pastes the code from the page the Cloud shows
                # them.
                url = re.search(r"https?://\S+", info.call_args[0][0])
                assert url is not None
                location = await oauth_test_helpers.pick_identity(url.group(0))
                self.assertTrue(
                    location.startswith(f"{self.cloud_url}{CODE_PAGE_PATH}?")
                )
                async with httpx.AsyncClient() as browser:
                    page = await browser.get(location)
                code = parse_qs(urlparse(location).query)["code"][0]
                self.assertIn(code, page.text)
                return f" {code}\n"

            signed_in = await login_with_pasted_code(
                cloud_url=self.cloud_url,
                read_line=read_line,
            )
        self.assertTrue(signed_in.user_id)
        self.assertEqual(credentials.load(self.cloud_url), signed_in)

    async def test_wrong_pasted_code_is_not_kept(self):

        async def read_line(prompt: str) -> str:
            return "not-the-code"

        with self.assertRaises(SystemExit):
            await login_with_pasted_code(
                cloud_url=self.cloud_url,
                read_line=read_line,
            )
        self.assertIsNone(credentials.load(self.cloud_url))


if __name__ == "__main__":
    unittest.main()
