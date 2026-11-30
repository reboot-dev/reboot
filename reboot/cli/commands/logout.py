"""`rbt logout`: ends the sign-in `rbt login` keeps for a Reboot
Cloud."""

import aiohttp
import argparse
from reboot.aio.auth.oauth_client import OAuthClientError, discover, revoke
from reboot.cli.common import credentials, terminal
from reboot.cli.common.credentials import DEFAULT_REBOOT_CLOUD_URL, Credentials
from reboot.cli.common.rc import ArgumentParser
from typing import Optional


def logout_subcommands() -> list[str]:
    return ['logout']


def register_logout(parser: ArgumentParser) -> None:
    parser.subcommand('logout').add_argument(
        '--cloud-url',
        type=str,
        help="the URL of the Reboot Cloud to sign out of",
        default=DEFAULT_REBOOT_CLOUD_URL,
        non_empty_string=True,
    )


async def handle_logout_subcommand(
    args: argparse.Namespace,
) -> Optional[int]:
    if args.subcommand != 'logout':
        return None
    await logout(cloud_url=args.cloud_url)
    return 0


async def _revoke(cloud_url: str, signed_in: Credentials) -> Optional[str]:
    """Revoke `signed_in` at the Cloud at `cloud_url`. Returns `None`
    when the Cloud revoked it, and otherwise why it is not known to
    be revoked."""
    try:
        metadata = await discover(cloud_url)
        if metadata.revocation_endpoint is None:
            return "this Reboot Cloud does not revoke sign-ins"
        await revoke(
            metadata.revocation_endpoint,
            client_id=signed_in.client_id,
            token=signed_in.refresh_token,
        )
    except OAuthClientError as e:
        return f"the Reboot Cloud refused to revoke it ({e})"
    except aiohttp.ClientError as e:
        return f"the Reboot Cloud could not be reached ({e})"
    return None


async def logout(*, cloud_url: str) -> None:
    """End the sign-in kept for the Cloud at `cloud_url`: revoke it at
    the Cloud, so that a copy of its tokens stops working too, and
    forget it.

    The sign-in is forgotten even when it could not be revoked, so
    that `rbt logout` always leaves this machine signed out; the
    person is told that its tokens may still work elsewhere until
    they expire.
    """
    cloud_url = cloud_url.rstrip('/')
    signed_in = credentials.load(cloud_url)
    if signed_in is None:
        terminal.info(f"You were not signed in to `{cloud_url}`.")
        return
    not_revoked = await _revoke(cloud_url, signed_in)
    credentials.delete(cloud_url)
    if not_revoked is None:
        terminal.info(f"Signed out of `{cloud_url}`.")
    else:
        terminal.warn(
            f"Signed out of `{cloud_url}` on this machine, but "
            f"{not_revoked}. A copy of the sign-in's tokens would keep "
            "working until they expire."
        )
