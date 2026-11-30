import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.tests import OAuthProviderForTest, Reboot
from tests.reboot.aio.auth import oauth_test_helpers


class OAuthGrantTest(unittest.IsolatedAsyncioTestCase):
    """The grant a refresh token belongs to: the sign-in it descends
    from."""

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

    async def test_refresh_stays_in_the_grant(self):
        client_id = await oauth_test_helpers.register(self.origin)
        tokens = await oauth_test_helpers.sign_in(self.origin, client_id)
        grant = oauth_test_helpers.claims(tokens["refresh_token"])["grant"]
        self.assertTrue(grant)
        response = await oauth_test_helpers.refresh(
            self.origin,
            client_id=client_id,
            refresh_token=tokens["refresh_token"],
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            oauth_test_helpers.claims(response.json()["refresh_token"]
                                     )["grant"],
            grant,
        )

    async def test_each_sign_in_is_a_grant(self):
        client_id = await oauth_test_helpers.register(self.origin)
        first = await oauth_test_helpers.sign_in(self.origin, client_id)
        second = await oauth_test_helpers.sign_in(self.origin, client_id)
        self.assertNotEqual(
            oauth_test_helpers.claims(first["refresh_token"])["grant"],
            oauth_test_helpers.claims(second["refresh_token"])["grant"],
        )


if __name__ == "__main__":
    unittest.main()
