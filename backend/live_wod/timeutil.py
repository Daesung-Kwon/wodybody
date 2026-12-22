"""UTC epoch ms 및 KST 날짜 헬퍼."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Optional

from utils.timezone import KOREA_TZ, get_korea_time


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def to_epoch_ms(dt: Optional[datetime]) -> Optional[int]:
    aware = as_utc(dt)
    if aware is None:
        return None
    return int(aware.timestamp() * 1000)


def now_ms() -> int:
    return int(utcnow().timestamp() * 1000)


def kst_today() -> date:
    return get_korea_time().date()


def kst_now() -> datetime:
    return get_korea_time()


def parse_iso_date(value: str) -> Optional[date]:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def daterange_ending(end: date, days: int) -> list[date]:
    start = end - timedelta(days=days - 1)
    return [start + timedelta(days=i) for i in range(days)]


KST = KOREA_TZ
