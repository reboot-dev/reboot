"""Revoked grants kept in the application's own Reboot state."""

import rbt.v1alpha1.errors_pb2
from rbt.std.collections.ordered_map.v1.ordered_map_rbt import OrderedMap
from reboot.aio.auth.oauth_server import Revocations
from reboot.aio.external import ExternalContext

# The id of the `OrderedMap` whose keys are the revoked grants.
_REVOKED_GRANTS_ID = "oauth-revoked-grants"


class OrderedMapRevocations(Revocations):
    """Keeps each revoked grant as a key of one `OrderedMap`, so the
    record is durable and every server process of the application
    reads the same one. The application must mount
    `ordered_map_library()`."""

    async def revoke(self, context: ExternalContext, grant: str) -> None:
        await OrderedMap.ref(_REVOKED_GRANTS_ID).insert(
            context,
            key=grant,
            bytes=b"",
        )

    async def revoked(self, context: ExternalContext, grant: str) -> bool:
        try:
            response = await OrderedMap.ref(_REVOKED_GRANTS_ID).search(
                context,
                key=grant,
            )
        except OrderedMap.SearchAborted as aborted:
            # The map is constructed by the first revocation; until
            # then nothing has been revoked.
            if isinstance(
                aborted.error,
                rbt.v1alpha1.errors_pb2.StateNotConstructed,
            ):
                return False
            raise
        return response.found
