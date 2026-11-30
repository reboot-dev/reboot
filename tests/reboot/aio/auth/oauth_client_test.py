import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_client import (
    OAuthClient,
    OAuthClientError,
    discover,
    register,
    revoke,
)
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.auth.pkce import pkce_pair
from reboot.aio.tests import OAuthProviderForTest, Reboot
from reboot.std.collections.ordered_map.v1.ordered_map import (
    ordered_map_library,
)
from tests.reboot.aio.auth import oauth_test_helpers
from typing import Any
from urllib.parse import parse_qs, urlparse

# A loopback redirect URI, as a command line tool registers.
REDIRECT_URI = "http://127.0.0.1:1/callback"

# The `state` a test's client sends along with a sign-in.
STATE = "opaque"


async def registered_client(origin: str) -> OAuthClient:
    """A client registered with the application at `origin`."""
    metadata = await discover(origin)
    assert metadata.registration_endpoint is not None
    return OAuthClient(
        authorization_endpoint=metadata.authorization_endpoint,
        token_endpoint=metadata.token_endpoint,
        client_id=await register(
            metadata.registration_endpoint,
            redirect_uris=[REDIRECT_URI],
            client_name="rbt",
        ),
    )


async def authorization_code(client: OAuthClient, challenge: str) -> str:
    """The code that a person signing in through `client` brings back
    to its redirect URI. Fails unless the `state` that comes back
    with it is `STATE`."""
    location = await oauth_test_helpers.pick_identity(
        client.authorization_url(
            redirect_uri=REDIRECT_URI,
            state=STATE,
            code_challenge=challenge,
        )
    )
    query = parse_qs(urlparse(location).query)
    assert query["state"] == [STATE], location
    return query["code"][0]


async def sign_in(client: OAuthClient) -> dict[str, Any]:
    """The token response of a sign-in through `client`."""
    verifier, challenge = pkce_pair()
    return await client.exchange_code(
        code=await authorization_code(client, challenge),
        redirect_uri=REDIRECT_URI,
        code_verifier=verifier,
    )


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
        self.assertIsNone(metadata.revocation_endpoint)

    async def test_discovery_of_a_non_server(self):
        with self.assertRaises(OAuthClientError) as raised:
            await discover(f"{self.origin}/not-an-authorization-server")
        self.assertEqual(raised.exception.error, "404")

    async def test_registration(self):
        client_id = await register(
            f"{self.origin}/__/oauth/register",
            redirect_uris=[REDIRECT_URI],
            client_name="rbt",
        )
        self.assertTrue(client_id)

    async def test_registration_without_redirect_uris(self):
        with self.assertRaises(OAuthClientError) as raised:
            await register(
                f"{self.origin}/__/oauth/register",
                redirect_uris=[],
                client_name="rbt",
            )
        self.assertEqual(raised.exception.error, "invalid_request")

    async def test_authorization_code_grant(self):
        client = await registered_client(self.origin)
        verifier, challenge = pkce_pair()
        tokens = await client.exchange_code(
            code=await authorization_code(client, challenge),
            redirect_uri=REDIRECT_URI,
            code_verifier=verifier,
        )
        self.assertIn("access_token", tokens)
        self.assertIn("refresh_token", tokens)

    async def test_exchange_with_the_wrong_verifier(self):
        client = await registered_client(self.origin)
        _, challenge = pkce_pair()
        code = await authorization_code(client, challenge)
        with self.assertRaises(OAuthClientError) as raised:
            await client.exchange_code(
                code=code,
                redirect_uri=REDIRECT_URI,
                code_verifier="not-the-verifier",
            )
        self.assertEqual(raised.exception.error, "invalid_grant")

    async def test_refresh(self):
        client = await registered_client(self.origin)
        tokens = await sign_in(client)
        refreshed = await client.refresh(
            refresh_token=tokens["refresh_token"],
        )
        self.assertIn("access_token", refreshed)
        self.assertIn("refresh_token", refreshed)

    async def test_refresh_with_something_else(self):
        client = await registered_client(self.origin)
        with self.assertRaises(OAuthClientError) as raised:
            await client.refresh(refresh_token="not-a-refresh-token")
        self.assertEqual(raised.exception.error, "invalid_grant")


class OAuthClientRevocationTest(unittest.IsolatedAsyncioTestCase):
    """`oauth_client.revoke()` against an application whose sign-ins
    can be revoked."""

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        self.addAsyncCleanup(self.rbt.stop)
        await self.rbt.up(
            Application(
                oauth=OAuth(
                    provider=OAuthProviderForTest(Development()),
                    allowed_origins=[],
                    revocation=True,
                ),
                libraries=[ordered_map_library()],
            ),
            local_envoy=True,
        )
        self.origin = self.rbt.http_localhost_url('')

    async def test_revoked_sign_in_cannot_be_refreshed(self):
        metadata = await discover(self.origin)
        self.assertEqual(
            metadata.revocation_endpoint, f"{self.origin}/__/oauth/revoke"
        )
        assert metadata.revocation_endpoint is not None
        client = await registered_client(self.origin)
        tokens = await sign_in(client)
        await revoke(
            metadata.revocation_endpoint,
            client_id=client.client_id,
            token=tokens["refresh_token"],
        )
        with self.assertRaises(OAuthClientError) as raised:
            await client.refresh(refresh_token=tokens["refresh_token"])
        self.assertEqual(raised.exception.error, "invalid_grant")


if __name__ == "__main__":
    unittest.main()
