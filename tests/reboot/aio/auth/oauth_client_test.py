import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_client import OAuthClientError, discover
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.tests import OAuthProviderForTest, Reboot


class OAuthClientTest(unittest.IsolatedAsyncioTestCase):
    """The functions of `reboot.aio.auth.oauth_client` against an
    application's OAuth server."""

    async def asyncSetUp(self) -> None:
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
        self.origin = self.rbt.http_localhost_url('')

    async def test_discovery(self):
        metadata = await discover(self.origin)
        self.assertEqual(metadata.issuer, self.origin)
        self.assertEqual(
            metadata.authorization_endpoint,
            f"{self.origin}/__/oauth/authorize",
        )
        self.assertEqual(
            metadata.token_endpoint, f"{self.origin}/__/oauth/token"
        )
        self.assertEqual(
            metadata.registration_endpoint,
            f"{self.origin}/__/oauth/register",
        )

    async def test_discovery_of_a_non_server(self):
        with self.assertRaises(OAuthClientError) as raised:
            await discover(f"{self.origin}/not-an-authorization-server")
        self.assertEqual(raised.exception.error, "404")


if __name__ == "__main__":
    unittest.main()
