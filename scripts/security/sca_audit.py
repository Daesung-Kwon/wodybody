#!/usr/bin/env python3
"""Report-only SCA audit for CI.

Runs npm audit (production deps) and pip-audit, prints a summary, and
exits 0 when the scanners themselves ran. Existing known findings are
reported, not used as a merge gate, so advisory-DB churn cannot flake
the build. Exit 2 means a scanner failed to execute.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
NPM_DIRS = ("frontend", "burnfat", "mobile")
PIP_AUDIT_VERSION = "2.10.1"


def _run(cmd: list[str], cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        check=False,
        capture_output=True,
        text=True,
    )


def audit_npm(directory: str) -> dict:
    path = ROOT / directory
    lockfile = path / "package-lock.json"
    if not lockfile.exists():
        return {"directory": directory, "skipped": "missing package-lock.json"}

    if not (path / "node_modules").exists():
        install = _run(["npm", "ci", "--ignore-scripts"], cwd=path)
        if install.returncode != 0:
            raise RuntimeError(
                f"npm ci failed in {directory}: {install.stderr.strip() or install.stdout.strip()}"
            )

    result = _run(["npm", "audit", "--omit=dev", "--json"], cwd=path)
    if not result.stdout.strip():
        raise RuntimeError(
            f"npm audit produced no JSON in {directory}: {result.stderr.strip()}"
        )
    try:
        payload = json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"npm audit JSON parse failed in {directory}: {exc}") from exc

    meta = (payload.get("metadata") or {}).get("vulnerabilities") or {}
    highs = []
    for name, info in (payload.get("vulnerabilities") or {}).items():
        severity = info.get("severity")
        if severity in {"critical", "high"}:
            highs.append(
                {
                    "name": name,
                    "severity": severity,
                    "range": info.get("range"),
                }
            )
    return {
        "directory": directory,
        "counts": meta,
        "high_or_critical": highs,
        "npm_exit": result.returncode,
    }


def audit_pip() -> dict:
    req = ROOT / "backend" / "requirements.txt"
    pip_audit = shutil.which("pip-audit")
    if not pip_audit:
        install = _run(
            [sys.executable, "-m", "pip", "install", f"pip-audit=={PIP_AUDIT_VERSION}"]
        )
        if install.returncode != 0:
            raise RuntimeError(f"pip-audit install failed: {install.stderr.strip()}")
        pip_audit = shutil.which("pip-audit") or str(
            Path(sys.executable).parent / "pip-audit"
        )

    result = _run(
        [
            pip_audit,
            "-r",
            str(req),
            "--no-deps",
            "--disable-pip",
            "--progress-spinner",
            "off",
            "-f",
            "json",
        ]
    )
    if not result.stdout.strip():
        raise RuntimeError(f"pip-audit produced no JSON: {result.stderr.strip()}")
    try:
        payload = json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"pip-audit JSON parse failed: {exc}") from exc

    deps = payload.get("dependencies", payload if isinstance(payload, list) else [])
    findings = []
    for dep in deps:
        for vuln in dep.get("vulns") or []:
            findings.append(
                {
                    "name": dep.get("name"),
                    "version": dep.get("version"),
                    "id": vuln.get("id"),
                    "aliases": vuln.get("aliases") or [],
                    "fix_versions": vuln.get("fix_versions") or [],
                }
            )
    unique = {(item["name"], item["id"]) for item in findings}
    return {
        "packages_with_findings": sorted({item["name"] for item in findings}),
        "unique_advisories": len(unique),
        "findings": findings,
        "pip_audit_exit": result.returncode,
    }


def main() -> int:
    os.chdir(ROOT)
    try:
        npm_reports = [audit_npm(directory) for directory in NPM_DIRS]
        pip_report = audit_pip()
    except Exception as exc:  # noqa: BLE001 — CI needs a single failure channel
        print(f"sca-audit: scanner failed: {exc}", file=sys.stderr)
        return 2

    print("sca-audit: report-only (does not fail on known findings)")
    for report in npm_reports:
        print(f"npm {report.get('directory')}: {json.dumps(report, ensure_ascii=False)}")
    print(
        "pip backend: "
        + json.dumps(
            {
                "packages_with_findings": pip_report["packages_with_findings"],
                "unique_advisories": pip_report["unique_advisories"],
            },
            ensure_ascii=False,
        )
    )
    for item in pip_report["findings"]:
        aliases = ",".join(item["aliases"])
        print(f"  {item['name']}=={item['version']} {item['id']} {aliases}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
