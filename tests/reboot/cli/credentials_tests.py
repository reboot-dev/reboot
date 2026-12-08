import os
import stat
import tempfile
import unittest
from reboot.cli.common import credentials
from reboot.cli.common.credentials import Credentials

CLOUD_URL = "https://cloud.test"

ALICE = Credentials(
    user_id="alice",
    access_token="access",
    refresh_token="refresh",
    expires_at=1,
    client_id="client",
)


class CredentialsTest(unittest.TestCase):
    """The sign-ins kept in the credentials file."""

    def setUp(self) -> None:
        self.config_home = tempfile.TemporaryDirectory()
        self.addCleanup(self.config_home.cleanup)
        os.environ["XDG_CONFIG_HOME"] = self.config_home.name

    def test_path_is_under_the_config_home(self):
        self.assertEqual(
            str(credentials.credentials_path()),
            os.path.join(self.config_home.name, "reboot", "credentials.json"),
        )

    def test_saved_sign_in_is_loaded(self):
        self.assertIsNone(credentials.load(CLOUD_URL))
        credentials.save(CLOUD_URL, ALICE)
        self.assertEqual(credentials.load(CLOUD_URL), ALICE)

    def test_file_is_readable_by_the_owner_only(self):
        credentials.save(CLOUD_URL, ALICE)
        mode = os.stat(credentials.credentials_path()).st_mode
        self.assertEqual(stat.S_IMODE(mode), 0o600)

    def test_file_with_a_wider_mode_is_narrowed(self):
        credentials.save(CLOUD_URL, ALICE)
        os.chmod(credentials.credentials_path(), 0o644)
        credentials.save(CLOUD_URL, ALICE)
        mode = os.stat(credentials.credentials_path()).st_mode
        self.assertEqual(stat.S_IMODE(mode), 0o600)

    def test_one_sign_in_per_cloud(self):
        other_cloud_url = "https://other.test"
        bob = Credentials(
            user_id="bob",
            access_token="access",
            refresh_token="refresh",
            expires_at=1,
            client_id="client",
        )
        credentials.save(CLOUD_URL, ALICE)
        credentials.save(other_cloud_url, bob)
        self.assertEqual(credentials.load(CLOUD_URL), ALICE)
        self.assertEqual(credentials.load(other_cloud_url), bob)

    def test_trailing_slash_names_the_same_cloud(self):
        credentials.save(f"{CLOUD_URL}/", ALICE)
        self.assertEqual(credentials.load(CLOUD_URL), ALICE)

    def test_delete_forgets_the_sign_in(self):
        credentials.save(CLOUD_URL, ALICE)
        self.assertTrue(credentials.delete(CLOUD_URL))
        self.assertIsNone(credentials.load(CLOUD_URL))
        self.assertFalse(credentials.delete(CLOUD_URL))

    def test_unreadable_file_is_no_sign_in(self):
        credentials.save(CLOUD_URL, ALICE)
        with open(credentials.credentials_path(), "w") as file:
            file.write("not json")
        self.assertIsNone(credentials.load(CLOUD_URL))


if __name__ == "__main__":
    unittest.main()
