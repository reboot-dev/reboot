"""`OAuth(revocation=True)`: an application whose clients can revoke
their sign-in at `/__/oauth/revoke`, with the revocations kept in the
application's state.
"""
import httpx
import unittest
from reboot.aio.applications import Application
from reboot.aio.auth.oauth import OAuth
from reboot.aio.auth.oauth_providers import Development
from reboot.aio.exceptions import InputError
from reboot.aio.tests import OAuthProviderForTest, Reboot
from reboot.std.collections.ordered_map.v1.ordered_map import (
    ordered_map_library,
)
from tests.reboot.aio.auth import oauth_test_helpers


async def revoke(origin: str, *, client_id: str, token: str) -> httpx.Response:
    """`POST /__/oauth/revoke`."""
    async with httpx.AsyncClient(base_url=origin) as client:
        return await client.post(
            "/__/oauth/revoke",
            data={
                "token": token,
                "client_id": client_id,
            },
        )


async def metadata(origin: str) -> dict:
    """The authorization server metadata of the application at
    `origin`."""
    async with httpx.AsyncClient(base_url=origin) as client:
        response = await client.get("/.well-known/oauth-authorization-server")
    return response.json()


class OAuthRevocationTest(unittest.IsolatedAsyncioTestCase):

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
        self.client_id = await oauth_test_helpers.register(self.origin)

    async def _assert_refresh(self, refresh_token: str, *, refused: bool):
        response = await oauth_test_helpers.refresh(
            self.origin,
            client_id=self.client_id,
            refresh_token=refresh_token,
        )
        if not refused:
            self.assertEqual(response.status_code, 200, response.text)
            return
        self.assertEqual(response.status_code, 400, response.text)
        self.assertEqual(response.json()["error"], "invalid_grant")

    async def test_metadata_names_the_revocation_endpoint(self):
        self.assertEqual(
            (await metadata(self.origin))["revocation_endpoint"],
            f"{self.origin}/__/oauth/revoke",
        )

    async def test_revoked_grant_cannot_be_refreshed(self):
        tokens = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        # Nothing has been revoked yet, so the sign-in refreshes.
        await self._assert_refresh(tokens["refresh_token"], refused=False)
        response = await revoke(
            self.origin,
            client_id=self.client_id,
            token=tokens["refresh_token"],
        )
        self.assertEqual(response.status_code, 200, response.text)
        await self._assert_refresh(tokens["refresh_token"], refused=True)

    async def test_revocation_covers_replaced_refresh_tokens(self):
        tokens = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        replaced = tokens["refresh_token"]
        response = await oauth_test_helpers.refresh(
            self.origin, client_id=self.client_id, refresh_token=replaced
        )
        current = response.json()["refresh_token"]
        response = await revoke(
            self.origin, client_id=self.client_id, token=current
        )
        self.assertEqual(response.status_code, 200, response.text)
        await self._assert_refresh(replaced, refused=True)

    async def test_revocation_leaves_other_grants(self):
        revoked = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        kept = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        await revoke(
            self.origin,
            client_id=self.client_id,
            token=revoked["refresh_token"],
        )
        await self._assert_refresh(kept["refresh_token"], refused=False)

    async def test_revoking_an_invalid_token_succeeds(self):
        response = await revoke(
            self.origin, client_id=self.client_id, token="not-a-token"
        )
        self.assertEqual(response.status_code, 200, response.text)

    async def test_an_access_token_cannot_be_revoked(self):
        tokens = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        response = await revoke(
            self.origin,
            client_id=self.client_id,
            token=tokens["access_token"],
        )
        self.assertEqual(response.status_code, 400, response.text)
        self.assertEqual(response.json()["error"], "unsupported_token_type")

    async def test_another_client_cannot_revoke(self):
        tokens = await oauth_test_helpers.sign_in(self.origin, self.client_id)
        response = await revoke(
            self.origin,
            client_id=await oauth_test_helpers.register(
                self.origin, ["http://localhost:4321/callback"]
            ),
            token=tokens["refresh_token"],
        )
        self.assertEqual(response.status_code, 400, response.text)
        await self._assert_refresh(tokens["refresh_token"], refused=False)


class OAuthWithoutRevocationTest(unittest.IsolatedAsyncioTestCase):
    """An application that has not asked for revocation offers none."""

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        self.addAsyncCleanup(self.rbt.stop)

    async def test_no_revocation_endpoint(self):
        await self.rbt.up(
            Application(
                oauth=OAuth(
                    provider=OAuthProviderForTest(Development()),
                    allowed_origins=[],
                ),
            ),
            local_envoy=True,
        )
        origin = self.rbt.http_localhost_url('')
        self.assertNotIn("revocation_endpoint", await metadata(origin))
        response = await revoke(origin, client_id="any", token="any")
        self.assertIn(response.status_code, (404, 405), response.text)

    async def test_revocation_needs_the_ordered_map_library(self):
        with self.assertRaisesRegex(InputError, "ordered_map_library"):
            await self.rbt.up(
                Application(
                    oauth=OAuth(
                        provider=OAuthProviderForTest(Development()),
                        allowed_origins=[],
                        revocation=True,
                    ),
                ),
                local_envoy=True,
            )


if __name__ == "__main__":
    unittest.main()
