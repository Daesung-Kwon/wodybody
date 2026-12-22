"""프로세스 내 레이트리밋. burnfat_ai._rate_limited 와 같은 방식."""

from __future__ import annotations

import time

_hits: dict[str, list[float]] = {}

CREATE_RATE_PER_MIN = 10
JOIN_RATE_PER_MIN = 120
COMPLETE_RATE_PER_MIN = 120


def rate_limited(key: str, limit: int, window: float = 60.0) -> bool:
    now = time.time()
    hits = _hits.setdefault(key, [])
    hits[:] = [t for t in hits if now - t < window]
    if len(hits) >= limit:
        return True
    hits.append(now)
    return False


def reset_rate_limits() -> None:
    _hits.clear()
