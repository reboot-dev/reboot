import httpx
import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.auth.oauth_server import CODE_PAGE_PATH
from reboot.aio.tests import OAuthProviderForTest, Reboot
from tests.reboot.aio.auth import oauth_test_helpers
from urllib.parse import parse_qs, urlparse


class OAuthCodePageTest(unittest.IsolatedAsyncioTestCase):
    """`/__/oauth/code`: the redirect target that shows the
    authorization code on a page for a client that cannot receive a
    redirect."""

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
        self.code_page_uri = f"{self.origin}{CODE_PAGE_PATH}"

    async def test_code_is_shown_and_exchangeable(self):
        client_id = await oauth_test_helpers.register(
            self.origin, [self.code_page_uri]
        )
        verifier, code, location = await oauth_test_helpers.authorize(
            self.origin, client_id, redirect_uri=self.code_page_uri
        )
        assert code is not None
        self.assertTrue(location.startswith(f"{self.code_page_uri}?"))
        async with httpx.AsyncClient() as client:
            response = await client.get(location)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn(code, response.text)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["referrer-policy"], "no-referrer")
        # The pasted code buys a token like any other, PKCE and all.
        response = await oauth_test_helpers.exchange(
            self.origin,
            client_id=client_id,
            code=code,
            verifier=verifier,
            redirect_uri=self.code_page_uri,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("access_token", response.json())

    async def test_only_a_code_for_this_page_is_shown(self):
        # A code issued for another redirect URI.
        client_id = await oauth_test_helpers.register(self.origin)
        _, code, _ = await oauth_test_helpers.authorize(self.origin, client_id)
        assert code is not None
        async with httpx.AsyncClient() as client:
            response = await client.get(
                self.code_page_uri, params={"code": code}
            )
            self.assertEqual(response.status_code, 400)
            # Not a code at all.
            response = await client.get(
                self.code_page_uri, params={"code": "<b>paste me</b>"}
            )
            self.assertEqual(response.status_code, 400)
            self.assertNotIn("paste me", response.text)
            # Neither a code nor an error.
            response = await client.get(self.code_page_uri)
            self.assertEqual(response.status_code, 400)

    async def test_refused_sign_in_explains_the_error(self):
        client_id = await oauth_test_helpers.register(
            self.origin, [self.code_page_uri]
        )
        _, code, location = await oauth_test_helpers.authorize(
            self.origin,
            client_id,
            redirect_uri=self.code_page_uri,
            approve_consent=False,
        )
        self.assertIsNone(code)
        query = parse_qs(urlparse(location).query)
        self.assertEqual(query["error"], ["access_denied"])
        async with httpx.AsyncClient() as client:
            response = await client.get(location)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertIn("was not approved", response.text)
            # An error nobody issued is not echoed.
            response = await client.get(
                self.code_page_uri, params={"error": "<b>call us</b>"}
            )
            self.assertEqual(response.status_code, 200)
            self.assertNotIn("call us", response.text)
            self.assertIn("invalid_request", response.text)


if __name__ == "__main__":
    unittest.main()
