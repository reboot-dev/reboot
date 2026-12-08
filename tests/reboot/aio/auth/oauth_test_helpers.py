"""The steps of signing in to a running application's OAuth server,
as a client and a person's browser take them over HTTP, for tests of
that server and of its clients."""

import html
import httpx
import jwt
import re
from reboot.aio.auth.pkce import pkce_pair
from typing import Any, Optional, Sequence
from urllib.parse import parse_qs, urlencode, urlparse

# Generous per-request HTTP timeout. Each request hits a full Reboot
# cluster plus a local Envoy, and some — notably the OAuth callback,
# which can run a distributed token-store transaction — can take
# several seconds on a loaded or degraded CI runner. `httpx`'s
# 5-second default is tight enough that such a request occasionally
# trips it and fails as a `ReadTimeout`; this headroom keeps that
# latency from reading as a failure, while Bazel's test timeout stays
# the real backstop against a genuine hang.
HTTP_TIMEOUT_SECONDS = 30.0

# The `redirect_uri` a client registers and uses unless a test says
# otherwise: a loopback address, as a native client listens on.
DEFAULT_REDIRECT_URI = "http://localhost:1234/callback"

# Path of the consent endpoint that the consent screen POSTs to.
CONSENT_PATH = "/__/oauth/consent"


def claims(token: str) -> dict[str, Any]:
    """The claims of a JWT the server minted, read without verifying
    the signature: tests assert on what was put in, not on its
    integrity."""
    return jwt.decode(token, options={"verify_signature": False})


async def register(
    origin: str,
    redirect_uris: Sequence[str] = (DEFAULT_REDIRECT_URI,),
    *,
    client_name: Optional[str] = None,
    client_uri: Optional[str] = None,
) -> str:
    """Dynamically register a client with the application at `origin`;
    returns its `client_id`."""
    body: dict[str, Any] = {"redirect_uris": list(redirect_uris)}
    if client_name is not None:
        body["client_name"] = client_name
    if client_uri is not None:
        body["client_uri"] = client_uri
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
        response = await client.post(f"{origin}/__/oauth/register", json=body)
    assert response.status_code == 201, response.text
    return response.json()["client_id"]


def authorization_url(
    origin: str,
    *,
    client_id: str,
    redirect_uri: str,
    code_challenge: str,
    state: str = "opaque",
) -> str:
    """The URL of `/__/oauth/authorize` at the application at `origin`
    that starts a sign-in as the client `client_id`."""
    query = urlencode(
        {
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
            "state": state,
        }
    )
    return f"{origin}/__/oauth/authorize?{query}"


def consent_token(consent_page_html: str) -> str:
    """The signed consent token in the consent page's hidden form
    field. The page HTML-escapes attribute values, so the token is
    unescaped back to its raw form."""
    match = re.search(r'name="consent" value="([^"]+)"', consent_page_html)
    assert match is not None, "consent page is missing its consent token"
    return html.unescape(match.group(1))


async def answer_consent(
    client: httpx.AsyncClient,
    consent_url: str,
    consent_page_html: str,
    *,
    approve: bool = True,
) -> httpx.Response:
    """Answer the consent screen: POST its token to `consent_url` with
    an approval, or a denial. Returns the resulting response without
    following its redirect.

    `client` must be the cookie-aware client that fetched the consent
    page, so that the CSRF cookie set on `/authorize` is sent back
    with the answer (the server requires the two to match)."""
    return await client.post(
        consent_url,
        data={
            "consent": consent_token(consent_page_html),
            "action": "approve" if approve else "deny",
        },
        follow_redirects=False,
    )


def identity_link(account_picker_html: str, identity: str) -> str:
    """The link that the development account picker offers for
    `identity`: the OAuth callback, carrying that identity. The page
    HTML-escapes the `href`, so the link is unescaped."""
    match = re.search(
        r'href="([^"]*?code=' + re.escape(identity) + r'[^"]*?)"',
        account_picker_html,
    )
    assert match is not None, f"account picker does not offer '{identity}'"
    return html.unescape(match.group(1))


async def pick_identity(
    authorization_url: str,
    *,
    identity: str = "Alice",
    approve_consent: bool = True,
) -> str:
    """What a person does in a browser sent to `authorization_url`:
    answer the consent screen when one is shown, then pick `identity`
    at the development account picker. Returns the URL the application
    redirected the browser to in the end, which is left unvisited."""
    parsed = urlparse(authorization_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as browser:
        response = await browser.get(authorization_url)
        if response.status_code == 200:
            response = await answer_consent(
                browser,
                f"{origin}{CONSENT_PATH}",
                response.text,
                approve=approve_consent,
            )
        assert response.status_code == 302, response.text
        location = response.headers["location"]
        if "/__/oauth/dev-login" in location:
            response = await browser.get(location)
            assert response.status_code == 200, response.text
            response = await browser.get(
                identity_link(response.text, identity)
            )
            assert response.status_code == 302, response.text
            location = response.headers["location"]
        return location


async def authorize(
    origin: str,
    client_id: str,
    *,
    redirect_uri: str = DEFAULT_REDIRECT_URI,
    approve_consent: bool = True,
) -> tuple[str, Optional[str], str]:
    """Sign in to the application at `origin` as the client
    `client_id`. Returns the PKCE verifier, the authorization code
    (`None` when the sign-in was refused), and the URL the browser was
    redirected to in the end."""
    code_verifier, code_challenge = pkce_pair()
    location = await pick_identity(
        authorization_url(
            origin,
            client_id=client_id,
            redirect_uri=redirect_uri,
            code_challenge=code_challenge,
        ),
        approve_consent=approve_consent,
    )
    code = parse_qs(urlparse(location).query).get("code", [None])[0]
    return code_verifier, code, location


async def exchange(
    origin: str,
    *,
    client_id: str,
    code: str,
    verifier: str,
    redirect_uri: str = DEFAULT_REDIRECT_URI,
) -> httpx.Response:
    """`POST /__/oauth/token` with `grant_type=authorization_code`."""
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
        return await client.post(
            f"{origin}/__/oauth/token",
            data={
                "grant_type": "authorization_code",
                "code": code,
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "code_verifier": verifier,
            },
        )


async def refresh(
    origin: str,
    *,
    client_id: str,
    refresh_token: str,
) -> httpx.Response:
    """`POST /__/oauth/token` with `grant_type=refresh_token`."""
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
        return await client.post(
            f"{origin}/__/oauth/token",
            data={
                "grant_type": "refresh_token",
                "refresh_token": refresh_token,
                "client_id": client_id,
            },
        )


async def sign_in(origin: str, client_id: str) -> dict[str, Any]:
    """The token response of a fresh sign-in to the application at
    `origin` as the client `client_id`."""
    verifier, code, _ = await authorize(origin, client_id)
    assert code is not None
    response = await exchange(
        origin, client_id=client_id, code=code, verifier=verifier
    )
    assert response.status_code == 200, response.text
    return response.json()
