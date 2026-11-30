import dataclasses
import os
import tempfile
import time
import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.tests import OAuthProviderForTest, Reboot
from reboot.cli.common import credentials
from reboot.cli.common.credentials import Credentials
from tests.reboot.aio.auth import oauth_test_helpers


class CredentialsRefreshTest(unittest.IsolatedAsyncioTestCase):
    """`credentials.fresh()` against an application standing in for
    the Cloud."""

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

    async def _sign_in(self) -> Credentials:
        """A sign-in to the Cloud, not yet kept."""
        client_id = await oauth_test_helpers.register(self.cloud_url)
        tokens = await oauth_test_helpers.sign_in(self.cloud_url, client_id)
        return Credentials(
            user_id="alice",
            access_token=tokens["access_token"],
            refresh_token=tokens["refresh_token"],
            expires_at=int(time.time()) + tokens["expires_in"],
            client_id=client_id,
        )

    async def test_no_sign_in(self):
        self.assertIsNone(await credentials.fresh(self.cloud_url))

    async def test_unexpired_sign_in_is_returned_as_kept(self):
        signed_in = await self._sign_in()
        credentials.save(self.cloud_url, signed_in)
        self.assertEqual(await credentials.fresh(self.cloud_url), signed_in)

    async def test_expired_sign_in_is_refreshed_and_kept(self):
        signed_in = await self._sign_in()
        credentials.save(
            self.cloud_url, dataclasses.replace(signed_in, expires_at=0)
        )
        refreshed = await credentials.fresh(self.cloud_url)
        assert refreshed is not None
        self.assertFalse(refreshed.expired)
        self.assertEqual(refreshed.user_id, signed_in.user_id)
        self.assertEqual(refreshed.client_id, signed_in.client_id)
        self.assertEqual(credentials.load(self.cloud_url), refreshed)

    async def test_sign_in_the_cloud_will_not_refresh(self):
        signed_in = await self._sign_in()
        credentials.save(
            self.cloud_url,
            dataclasses.replace(
                signed_in,
                refresh_token="not-a-refresh-token",
                expires_at=0,
            ),
        )
        self.assertIsNone(await credentials.fresh(self.cloud_url))


if __name__ == "__main__":
    unittest.main()
