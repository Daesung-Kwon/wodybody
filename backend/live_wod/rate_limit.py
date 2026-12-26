"""프로세스 내 레이트리밋. burnfat_ai._rate_limited 와 같은 방식."""

from __future__ import annotations

import time

_hits: dict[str, list[float]] = {}
_windows: dict[str, float] = {}
_calls_since_prune = 0

CREATE_RATE_PER_MIN = 10
JOIN_RATE_PER_MIN = 120
COMPLETE_RATE_PER_MIN = 120
DELETE_RATE_PER_MIN = 10

# 주기적 정리 주기와 키 상한. 만료 키가 쌓여 메모리가 무한 증가하지 않게 한다.
_PRUNE_EVERY_CALLS = 32
_MAX_TRACKED_KEYS = 4096


def _drop_key(key: str) -> None:
    _hits.pop(key, None)
    _windows.pop(key, None)


def prune_expired_rate_limits(now: float | None = None) -> None:
    """윈도우가 지난 키를 저장 dict 에서 제거한다."""
    current = time.time() if now is None else now
    for key in list(_hits):
        window = _windows.get(key, 60.0)
        alive = [t for t in _hits[key] if current - t < window]
        if not alive:
            _drop_key(key)
        else:
            _hits[key] = alive


def rate_limited(key: str, limit: int, window: float = 60.0) -> bool:
    global _calls_since_prune
    now = time.time()
    hits = [t for t in _hits.get(key, []) if now - t < window]
    if not hits:
        # 윈도우가 지나 비어 버린 키는 즉시 삭제한다.
        _drop_key(key)
    else:
        _hits[key] = hits
        _windows[key] = window

    _calls_since_prune += 1
    if _calls_since_prune >= _PRUNE_EVERY_CALLS or len(_hits) >= _MAX_TRACKED_KEYS:
        prune_expired_rate_limits(now)
        _calls_since_prune = 0
    elif key not in _hits:
        # 다른 키의 만료도 호출마다 한 번씩 훑어 장기 운영 누수를 막는다.
        prune_expired_rate_limits(now)

    hits = _hits.get(key, [])
    if len(hits) >= limit:
        return True
    hits.append(now)
    _hits[key] = hits
    _windows[key] = window
    return False


def reset_rate_limits() -> None:
    global _calls_since_prune
    _hits.clear()
    _windows.clear()
    _calls_since_prune = 0
