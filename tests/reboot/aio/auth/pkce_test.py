import unittest
from reboot.aio.auth.pkce import code_challenge, pkce_pair


class PKCETest(unittest.TestCase):

    def test_code_challenge_of_the_rfc_example(self):
        # The verifier and challenge of RFC 7636 Appendix B.
        self.assertEqual(
            code_challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
        )

    def test_pair_is_a_verifier_and_its_challenge(self):
        code_verifier, challenge = pkce_pair()
        self.assertEqual(challenge, code_challenge(code_verifier))
        # RFC 7636 §4.1 allows 43 to 128 characters.
        self.assertTrue(43 <= len(code_verifier) <= 128)

    def test_pairs_differ(self):
        self.assertNotEqual(pkce_pair(), pkce_pair())


if __name__ == "__main__":
    unittest.main()
