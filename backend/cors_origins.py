"""CORS origin allowlist.

Live Flask-CORS setup is in ``app.py``. ``config/settings.py`` is unused.

Production keeps the public site origins (and any other non-dev origin listed
in ``CORS_ORIGINS``, such as the BurnFat Vercel host). Loopback and Capacitor
dev schemes are included only outside production, or when
``CORS_ALLOW_DEV_ORIGINS`` is truthy.

Flask-CORS 4 defaults ``always_send=True``. With no ``Origin`` header it sorts
the allowlist and, because ``MultiDict.items()`` keeps only the first value,
emits ``Access-Control-Allow-Origin`` for that first entry
(``http://localhost:3000`` when it is configured) plus
``Access-Control-Allow-Credentials``. Callers must pass ``always_send=False``.
"""

from __future__ import annotations

from urllib.parse import urlparse

# Browsers that actually call this API in production.
PRODUCTION_ORIGINS: tuple[str, ...] = (
    "https://wodybody.com",
    "https://www.wodybody.com",
    "https://burnfat.wodybody.com",
)

# Vite dev servers (frontend :3000, BurnFat :5173). Not added when production
# and the dev flag is off, even if CORS_ORIGINS still lists them.
# https://localhost and capacitor://localhost are also dev origins when they
# appear in CORS_ORIGINS, but they are not inserted by default. The shipped
# Capacitor shell (iosScheme/androidScheme https) would send https://localhost,
# and production does not allow that origin today.
DEV_ORIGINS: tuple[str, ...] = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)

_TRUTHY = {"1", "true", "yes", "on"}
_DEV_HOSTS = {"localhost", "127.0.0.1", "::1"}
_DEV_SCHEMES = {"capacitor", "ionic"}


def _split(raw: str | None) -> list[str]:
    if not raw:
        return []
    return [part.strip() for part in raw.split(",") if part.strip()]


def is_dev_origin(origin: str) -> bool:
    """Loopback hosts (any port) and Capacitor/Ionic dev schemes."""
    parsed = urlparse(origin.strip())
    scheme = (parsed.scheme or "").lower()
    host = (parsed.hostname or "").lower()
    if scheme in _DEV_SCHEMES:
        return True
    return host in _DEV_HOSTS


def dev_origins_enabled(production: bool, allow_dev_flag: str | None) -> bool:
    """Explicit flag wins. Otherwise dev origins are on only outside production."""
    if allow_dev_flag is not None and allow_dev_flag.strip() != "":
        return allow_dev_flag.strip().lower() in _TRUTHY
    return not production


def configured_dev_origins(cors_origins_env: str | None) -> list[str]:
    """Dev origins an operator put in CORS_ORIGINS (not the built-in defaults)."""
    return [origin for origin in _split(cors_origins_env) if is_dev_origin(origin)]


def resolve_cors_origins(
    *,
    cors_origins_env: str | None,
    production: bool,
    allow_dev_flag: str | None,
) -> list[str]:
    """Build the allowlist used by Flask-CORS and Socket.IO.

    The three public origins are always included so a partial env value cannot
    drop them. Other non-dev origins from ``CORS_ORIGINS`` are kept (for
    example ``https://wodybody.vercel.app``). Dev origins are omitted in
    production unless ``allow_dev_flag`` is truthy.
    """
    allow_dev = dev_origins_enabled(production, allow_dev_flag)
    ordered: list[str] = []
    seen: set[str] = set()

    def add(origin: str) -> None:
        if origin in seen:
            return
        if is_dev_origin(origin) and not allow_dev:
            return
        seen.add(origin)
        ordered.append(origin)

    for origin in PRODUCTION_ORIGINS:
        add(origin)
    for origin in _split(cors_origins_env):
        add(origin)
    if allow_dev:
        for origin in DEV_ORIGINS:
            add(origin)
    return ordered
