#!/usr/bin/env python3
"""High-confidence secret pattern scan for CI and local use.

Fails (exit 1) only on likely real credentials. Placeholder values in
example env files and documentation markers are ignored. Secret values
are never printed.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Iterator


SKIP_DIR_NAMES = {
    ".git",
    "node_modules",
    "dist",
    "build",
    "coverage",
    ".venv",
    "venv",
    "__pycache__",
    "playwright-report",
    "test-results",
}

SKIP_SUFFIXES = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".mp4",
    ".ico",
    ".woff",
    ".woff2",
    ".ttf",
    ".eot",
    ".pdf",
    ".zip",
    ".gz",
    ".lock",
}

# Documentation / detector strings that mention a marker without embedding a key.
ALLOWLIST_LINE_SUBSTRINGS = (
    "BEGIN PRIVATE KEY ~ END PRIVATE KEY",
    "if 'BEGIN PRIVATE KEY' not in p8_raw",
    'if "BEGIN PRIVATE KEY" not in p8_raw',
)

PLACEHOLDER_HINTS = (
    "your-",
    "example",
    "placeholder",
    "changeme",
    "change_me",
    "dummy",
    "fake",
    "redacted",
    "xxxx",
    "todo",
    "replace",
    "<",
    "test-anon-key",
    "test-secret",
    "sample",
)

PLACEHOLDER_PASSWORDS = {
    "password",
    "postgres",
    "secret",
    "pass",
    "passwd",
}


@dataclass(frozen=True)
class Rule:
    name: str
    pattern: re.Pattern[str]


RULES: tuple[Rule, ...] = (
    Rule("aws_access_key_id", re.compile(r"AKIA[0-9A-Z]{16}")),
    Rule("github_pat", re.compile(r"ghp_[A-Za-z0-9]{36}")),
    Rule("github_oauth", re.compile(r"gh[oursa]_[A-Za-z0-9]{36}")),
    Rule("slack_token", re.compile(r"xox[baprs]-[A-Za-z0-9-]{10,}")),
    Rule("stripe_live", re.compile(r"(?:sk|pk|rk)_live_[A-Za-z0-9]{16,}")),
    Rule("sendgrid", re.compile(r"SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}")),
    Rule("openai_like", re.compile(r"sk-(?:proj-)?[A-Za-z0-9]{32,}")),
    Rule("anthropic", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
    Rule("google_api_key", re.compile(r"AIza[0-9A-Za-z_-]{35}")),
    Rule("npm_token", re.compile(r"npm_[A-Za-z0-9]{36}")),
    Rule(
        "private_key_pem",
        re.compile(
            r"-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----"
            r"\s+[A-Za-z0-9+/=\n\r]{32,}",
            re.MULTILINE,
        ),
    ),
    Rule(
        "db_url_with_password",
        re.compile(
            r"(?i)(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?)://"
            r"[^:\s/]+:([^@\s/]+)@([^/\s:]+)"
        ),
    ),
)


@dataclass(frozen=True)
class Finding:
    path: str
    line: int
    rule: str


def _is_placeholder(value: str) -> bool:
    lowered = value.lower()
    return any(hint in lowered for hint in PLACEHOLDER_HINTS)


def _line_allowed(line: str) -> bool:
    return any(token in line for token in ALLOWLIST_LINE_SUBSTRINGS)


def iter_files(root: Path) -> Iterator[Path]:
    git_files = _git_tracked_files(root)
    if git_files is not None:
        for rel in git_files:
            path = root / rel
            if path.is_file() and path.suffix.lower() not in SKIP_SUFFIXES:
                yield path
        return

    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [name for name in dirnames if name not in SKIP_DIR_NAMES]
        for filename in filenames:
            path = Path(dirpath) / filename
            if path.suffix.lower() in SKIP_SUFFIXES:
                continue
            yield path


def _git_tracked_files(root: Path) -> list[str] | None:
    try:
        result = subprocess.run(
            ["git", "-C", str(root), "ls-files", "-z"],
            check=False,
            capture_output=True,
        )
    except OSError:
        return None
    if result.returncode != 0:
        return None
    raw = result.stdout.split(b"\0")
    return [item.decode("utf-8", "replace") for item in raw if item]


def scan_text(path: str, text: str) -> list[Finding]:
    findings: list[Finding] = []
    lines = text.splitlines()
    for rule in RULES:
        for match in rule.pattern.finditer(text):
            line_no = text.count("\n", 0, match.start()) + 1
            line = lines[line_no - 1] if 0 < line_no <= len(lines) else ""
            if _line_allowed(line) or _line_allowed(match.group(0)):
                continue
            captured = match.group(1) if match.lastindex else match.group(0)
            if rule.name == "db_url_with_password":
                host = (match.group(2) or "").lower()
                if host in {"localhost", "127.0.0.1", "::1"}:
                    continue
                if _is_placeholder(captured) or captured.lower() in PLACEHOLDER_PASSWORDS:
                    continue
            elif _is_placeholder(captured):
                continue
            findings.append(Finding(path=path, line=line_no, rule=rule.name))
    return findings


def scan_tree(root: Path) -> list[Finding]:
    findings: list[Finding] = []
    for path in iter_files(root):
        try:
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        rel = str(path.relative_to(root))
        findings.extend(scan_text(rel, text))
    return findings


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "root",
        nargs="?",
        default=".",
        help="Repository root to scan (default: current directory)",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)
    root = Path(args.root).resolve()
    findings = scan_tree(root)
    if not findings:
        print(f"secrets-scan: 0 findings in {root}")
        return 0

    print(f"secrets-scan: {len(findings)} finding(s)")
    for finding in findings:
        print(f"  {finding.path}:{finding.line} [{finding.rule}]")
    return 1


if __name__ == "__main__":
    sys.exit(main())
