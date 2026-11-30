"""PKCE (RFC 7636) with the S256 challenge method: how a public OAuth
client proves, when it exchanges an authorization code, that it is the
client the code was issued to."""

import base64
import hashlib
import secrets


def code_challenge(code_verifier: str) -> str:
    """The S256 code challenge of `code_verifier` (RFC 7636 §4.2): the
    URL-safe, unpadded base64 of its SHA-256 digest."""
    return base64.urlsafe_b64encode(
        hashlib.sha256(code_verifier.encode()).digest()
    ).rstrip(b"=").decode()


def pkce_pair() -> tuple[str, str]:
    """A fresh code verifier and its S256 code challenge."""
    code_verifier = secrets.token_urlsafe(64)
    return code_verifier, code_challenge(code_verifier)
