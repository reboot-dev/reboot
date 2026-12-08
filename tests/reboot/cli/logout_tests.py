import os
import tempfile
import time
import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.tests import OAuthProviderForTest, Reboot
from reboot.cli.commands.logout import logout
from reboot.cli.common import credentials
from reboot.cli.common.credentials import Credentials
from reboot.std.collections.ordered_map.v1.ordered_map import (
    ordered_map_library,
)
from tests.reboot.aio.auth import oauth_test_helpers
from unittest import mock


async def _sign_in(cloud_url: str) -> Credentials:
    """A sign-in to the Cloud at `cloud_url`, kept."""
    client_id = await oauth_test_helpers.register(cloud_url)
    tokens = await oauth_test_helpers.sign_in(cloud_url, client_id)
    signed_in = Credentials(
        user_id="alice",
        access_token=tokens["access_token"],
        refresh_token=tokens["refresh_token"],
        expires_at=int(time.time()) + tokens["expires_in"],
        client_id=client_id,
    )
    credentials.save(cloud_url, signed_in)
    return signed_in


class LogoutTest(unittest.IsolatedAsyncioTestCase):
    """`rbt logout` against an application standing in for the
    Cloud."""

    async def asyncSetUp(self) -> None:
        self.config_home = tempfile.TemporaryDirectory()
        self.addCleanup(self.config_home.cleanup)
        os.environ["XDG_CONFIG_HOME"] = self.config_home.name
        self.rbt = Reboot()
        await self.rbt.start()
        self.addAsyncCleanup(self.rbt.stop)

    async def _cloud(self, *, revocation: bool) -> str:
        """Bring up the Cloud and return its URL."""
        await self.rbt.up(
            Application(
                oauth=OAuth(
                    provider=OAuthProviderForTest(Development()),
                    allowed_origins=[],
                    revocation=revocation,
                ),
                libraries=[ordered_map_library()],
            ),
            local_envoy=True,
        )
        return self.rbt.http_localhost_url('')

    async def test_sign_in_is_revoked_and_forgotten(self):
        cloud_url = await self._cloud(revocation=True)
        signed_in = await _sign_in(cloud_url)
        with mock.patch("reboot.cli.common.terminal.warn") as warn:
            await logout(cloud_url=cloud_url)
        warn.assert_not_called()
        self.assertIsNone(credentials.load(cloud_url))
        # A copy of the refresh token no longer works.
        response = await oauth_test_helpers.refresh(
            cloud_url,
            client_id=signed_in.client_id,
            refresh_token=signed_in.refresh_token,
        )
        self.assertEqual(response.status_code, 400, response.text)
        self.assertEqual(response.json()["error"], "invalid_grant")

    async def test_cloud_without_revocation(self):
        cloud_url = await self._cloud(revocation=False)
        await _sign_in(cloud_url)
        with mock.patch("reboot.cli.common.terminal.warn") as warn:
            await logout(cloud_url=cloud_url)
        self.assertIn("does not revoke", warn.call_args[0][0])
        self.assertIsNone(credentials.load(cloud_url))

    async def test_unreachable_cloud(self):
        # Nothing listens on this port.
        cloud_url = "http://127.0.0.1:1"
        credentials.save(
            cloud_url,
            Credentials(
                user_id="alice",
                access_token="access",
                refresh_token="refresh",
                expires_at=0,
                client_id="client",
            ),
        )
        with mock.patch("reboot.cli.common.terminal.warn") as warn:
            await logout(cloud_url=cloud_url)
        self.assertIn("could not be reached", warn.call_args[0][0])
        self.assertIsNone(credentials.load(cloud_url))

    async def test_not_signed_in(self):
        cloud_url = await self._cloud(revocation=True)
        with mock.patch("reboot.cli.common.terminal.info") as info:
            await logout(cloud_url=cloud_url)
        self.assertIn("not signed in", info.call_args[0][0])


if __name__ == "__main__":
    unittest.main()
