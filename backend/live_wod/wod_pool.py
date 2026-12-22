"""30일 3트랙 WOD 풀 어댑터.

Railway Root Directory 가 /backend 이므로 런타임은 backend/live_wod/data 사본을 읽는다.
원본은 frontend/src/data/daily-wods-30d.json 이며 테스트가 두 파일의 동일성을 고정한다.
배정 규칙은 frontend/src/lib/wodPool.ts 와 같다: 시작일 2026-01-01, 매일 06:00 KST 롤오버.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from live_wod.timeutil import kst_now
from live_wod.validate import TRACKS

POOL_START = date(2026, 1, 1)
POOL_DAYS = 30

_BACKEND_COPY = Path(__file__).resolve().parent / 'data' / 'daily-wods-30d.json'
_FRONTEND_SOURCE = (
    Path(__file__).resolve().parents[2] / 'frontend' / 'src' / 'data' / 'daily-wods-30d.json'
)


def pool_json_paths() -> tuple[Path, Path]:
    return _BACKEND_COPY, _FRONTEND_SOURCE


@lru_cache(maxsize=1)
def load_pool() -> dict[str, Any]:
    path = _BACKEND_COPY if _BACKEND_COPY.is_file() else _FRONTEND_SOURCE
    with path.open(encoding='utf-8') as fh:
        data = json.load(fh)
    if not isinstance(data, dict) or not isinstance(data.get('wods'), list):
        raise RuntimeError('daily WOD pool JSON is invalid')
    return data


def assignment_date(now: Optional[datetime] = None) -> date:
    current = now or kst_now()
    local_date = current.date()
    if current.hour < 6:
        return local_date - timedelta(days=1)
    return local_date


def day_index_for_date(day: date) -> int:
    diff = (day - POOL_START).days
    return (diff % POOL_DAYS) + 1


def wrap_day_index(index: int) -> int:
    return ((int(index) - 1) % POOL_DAYS) + 1


def wod_for(day_index: int, track: str) -> Optional[dict[str, Any]]:
    key_day = wrap_day_index(day_index)
    for wod in load_pool()['wods']:
        if wod.get('dayIndex') == key_day and wod.get('track') == track:
            return wod
    return None


def snapshot_three_tracks(day_index: int) -> dict[str, Any]:
    snapshot: dict[str, Any] = {}
    for track in TRACKS:
        wod = wod_for(day_index, track)
        if wod is None:
            raise RuntimeError(f'missing WOD for day {day_index} track {track}')
        snapshot[track] = wod
    snapshot['dayIndex'] = wrap_day_index(day_index)
    return snapshot


def resolve_day_index(wod_source: str, pool_day: Optional[int], session_date: date) -> int:
    if wod_source == 'pool_day':
        if pool_day is None:
            raise ValueError('pool_day_required')
        day = int(pool_day)
        if day < 1 or day > POOL_DAYS:
            raise ValueError('pool_day_invalid')
        return day
    return day_index_for_date(session_date)
