"""CORS allowlist and response headers.

No Origin, or an Origin that is not allowed, must not emit
Access-Control-Allow-Origin. Dev origins stay out of production unless
CORS_ALLOW_DEV_ORIGINS is set. The three public sites always stay.
"""

import pytest

from app import _cors_origins
from cors_origins import (
    PRODUCTION_ORIGINS,
    dev_origins_enabled,
    resolve_cors_origins,
)

# Matches the origins production was reflecting on 2026-12-02, plus :5173
# which env.example used to recommend and production did not accept.
_PROD_ENV = (
    "https://wodybody.com,"
    "https://www.wodybody.com,"
    "https://burnfat.wodybody.com,"
    "https://wodybody.vercel.app,"
    "http://localhost:3000,"
    "http://localhost:5173,"
    "https://localhost,"
    "capacitor://localhost"
)


def test_app_allowlist_keeps_public_origins_and_local_dev():
    # This process is FLASK_ENV=testing, so dev origins are included.
    for origin in PRODUCTION_ORIGINS:
        assert origin in _cors_origins
    assert "http://localhost:3000" in _cors_origins
    assert "http://localhost:5173" in _cors_origins
    assert "https://evil.example.com" not in _cors_origins


def test_no_origin_does_not_emit_acao(client):
    resp = client.get("/api/health")
    assert "Access-Control-Allow-Origin" not in resp.headers
    assert "Access-Control-Allow-Credentials" not in resp.headers


def test_unknown_origin_does_not_emit_acao(client):
    resp = client.get("/api/health", headers={"Origin": "https://evil.example.com"})
    assert resp.status_code == 200
    assert "Access-Control-Allow-Origin" not in resp.headers
    assert "Access-Control-Allow-Credentials" not in resp.headers


@pytest.mark.parametrize("origin", list(PRODUCTION_ORIGINS))
def test_public_origins_are_echoed(client, origin):
    resp = client.get("/api/health", headers={"Origin": origin})
    assert resp.status_code == 200
    assert resp.headers.get("Access-Control-Allow-Origin") == origin
    assert resp.headers.get("Access-Control-Allow-Credentials") == "true"
    assert resp.headers.getlist("Access-Control-Allow-Origin") == [origin]


def test_dev_origin_allowed_outside_production(client):
    resp = client.get("/api/health", headers={"Origin": "http://localhost:3000"})
    assert resp.headers.get("Access-Control-Allow-Origin") == "http://localhost:3000"
    resp_5173 = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert resp_5173.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"


@pytest.mark.parametrize("origin", list(PRODUCTION_ORIGINS))
def test_preflight_for_public_origins(client, origin):
    resp = client.options(
        "/api/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type,x-device-secret",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("Access-Control-Allow-Origin") == origin
    assert resp.headers.get("Access-Control-Allow-Credentials") == "true"
    allow_headers = (resp.headers.get("Access-Control-Allow-Headers") or "").lower()
    assert "authorization" in allow_headers
    assert "content-type" in allow_headers
    assert "x-device-secret" in allow_headers
    allow_methods = resp.headers.get("Access-Control-Allow-Methods") or ""
    assert "POST" in allow_methods
    assert "OPTIONS" in allow_methods


def test_preflight_rejects_unknown_origin(client):
    resp = client.options(
        "/api/health",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert "Access-Control-Allow-Origin" not in resp.headers
    assert "Access-Control-Allow-Headers" not in resp.headers


def test_production_drops_dev_origins_and_keeps_vercel_host():
    origins = resolve_cors_origins(
        cors_origins_env=_PROD_ENV,
        production=True,
        allow_dev_flag=None,
    )
    for origin in PRODUCTION_ORIGINS:
        assert origin in origins
    assert "https://wodybody.vercel.app" in origins
    assert "http://localhost:3000" not in origins
    assert "http://localhost:5173" not in origins
    assert "http://127.0.0.1:3000" not in origins
    assert "https://localhost" not in origins
    assert "capacitor://localhost" not in origins


def test_production_without_env_still_has_public_origins_only():
    origins = resolve_cors_origins(
        cors_origins_env=None,
        production=True,
        allow_dev_flag=None,
    )
    assert list(origins) == list(PRODUCTION_ORIGINS)


def test_dev_flag_keeps_localhost_in_production():
    origins = resolve_cors_origins(
        cors_origins_env=_PROD_ENV,
        production=True,
        allow_dev_flag="true",
    )
    assert "http://localhost:3000" in origins
    assert "https://wodybody.vercel.app" in origins
    assert "https://burnfat.wodybody.com" in origins
    assert "https://localhost" in origins


def test_outside_production_includes_dev_defaults_even_if_env_is_public_only():
    origins = resolve_cors_origins(
        cors_origins_env="https://wodybody.com,https://wodybody.vercel.app",
        production=False,
        allow_dev_flag=None,
    )
    assert "https://wodybody.vercel.app" in origins
    assert "http://localhost:3000" in origins
    assert "http://localhost:5173" in origins


def test_explicit_flag_false_strips_dev_origins_outside_production():
    origins = resolve_cors_origins(
        cors_origins_env=_PROD_ENV,
        production=False,
        allow_dev_flag="false",
    )
    assert "http://localhost:3000" not in origins
    assert "https://burnfat.wodybody.com" in origins


@pytest.mark.parametrize(
    ("production", "flag", "expected"),
    [
        (True, None, False),
        (True, "", False),
        (True, "true", True),
        (True, "YES", True),
        (True, "0", False),
        (False, None, True),
        (False, "false", False),
        (False, "on", True),
    ],
)
def test_dev_origins_enabled(production, flag, expected):
    assert dev_origins_enabled(production, flag) is expected
