"""Unit tests for the high-confidence secret scanner."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from scan_secrets import scan_text, scan_tree


# Concatenate so this test file itself does not contain a live-looking secret.
_FAKE_AWS = "AKIA" + "1234567890ABCDEF"
_FAKE_GHP = "ghp_" + ("A" * 36)
_FAKE_PEM = (
    "-----BEGIN PRIVATE KEY-----\n"
    + ("A" * 64)
    + "\n-----END PRIVATE KEY-----\n"
)
_FAKE_DB_URL = (
    "postgresql://"
    + "app:"
    + "s3cr3tValue99"
    + "@db.internal:5432/app"
)


class ScanSecretsTests(unittest.TestCase):
    def test_detects_aws_key(self) -> None:
        findings = scan_text("app.py", f'AWS_KEY = "{_FAKE_AWS}"\n')
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0].rule, "aws_access_key_id")
        self.assertEqual(findings[0].line, 1)

    def test_detects_github_pat(self) -> None:
        findings = scan_text("ci.yml", f"token: {_FAKE_GHP}\n")
        self.assertEqual(findings[0].rule, "github_pat")

    def test_detects_pem_private_key(self) -> None:
        findings = scan_text("key.pem", _FAKE_PEM)
        self.assertTrue(any(item.rule == "private_key_pem" for item in findings))

    def test_ignores_placeholder_db_url(self) -> None:
        text = "DATABASE_URL=postgresql://postgres:password@localhost:5432/crossfit\n"
        self.assertEqual(scan_text("backend/env.example", text), [])

    def test_ignores_your_password_placeholder(self) -> None:
        text = "DATABASE_URL=postgresql://postgres:your-password@localhost:5432/crossfit\n"
        self.assertEqual(scan_text("backend/env.example", text), [])

    def test_detects_real_looking_db_password(self) -> None:
        text = f"DATABASE_URL={_FAKE_DB_URL}\n"
        findings = scan_text("backend/.env", text)
        self.assertEqual(findings[0].rule, "db_url_with_password")

    def test_ignores_localhost_dev_db_url(self) -> None:
        text = "DATABASE_URL=postgresql://crossfit_user:crossfit_password@localhost:5432/crossfit\n"
        self.assertEqual(scan_text("LOCAL_POSTGRES_GUIDE.md", text), [])

    def test_ignores_docs_private_key_marker(self) -> None:
        text = "`APNS_KEY_P8` = .p8 파일 본문(BEGIN PRIVATE KEY ~ END PRIVATE KEY) 또는 base64\n"
        self.assertEqual(scan_text("docs/RELEASE_CHECKLIST.md", text), [])

    def test_clean_tree_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "readme.md").write_text("no secrets here\n", encoding="utf-8")
            self.assertEqual(scan_tree(root), [])

    def test_dirty_tree_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "leak.py").write_text(f'TOKEN = "{_FAKE_GHP}"\n', encoding="utf-8")
            findings = scan_tree(root)
            self.assertEqual(len(findings), 1)
            self.assertEqual(findings[0].path, "leak.py")


if __name__ == "__main__":
    unittest.main()
