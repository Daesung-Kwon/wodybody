"""오늘 화면에 올릴 WOD인지 제목 날짜와 만든 날로 가른다.

제목이 `10/17(금) M-Fit`처럼 날짜로 시작하면 그 달·일이 오늘일 때만 오늘의 WOD다.
제목에 날짜가 없으면, 만든 날(서울 달력)이 오늘인 것만 오늘 운동으로 본다.
"""

from __future__ import annotations

import re
from datetime import date, datetime

from utils.timezone import KOREA_TZ

# 제목 맨 앞만 본다. "20분 EMOM" 같은 본문은 날짜가 아니다.
_ISO_PREFIX = re.compile(
    r'^\s*(?P<year>\d{4})[./-](?P<month>\d{1,2})[./-](?P<day>\d{1,2})'
    r'(?:\s*\([^)]{1,8}\))?'
)
_MD_PREFIX = re.compile(
    r'^\s*(?P<month>\d{1,2})/(?P<day>\d{1,2})(?:\s*\([^)]{1,8}\))?'
)
_NAIVE_STAMP = re.compile(r'^(\d{4})-(\d{2})-(\d{2})')
_OFFSET = re.compile(r'(?:Z|[+-]\d{2}:?\d{2})$')

EMPTY_TODAY_REASON = (
    '오늘 날짜의 WOD가 없습니다. 라이브러리에서 오늘 운동을 만들어 주세요.'
)


def title_calendar_parts(title: str | None) -> tuple[int | None, int, int] | None:
    """제목 앞의 (연도 또는 None, 월, 일). 날짜가 없으면 None."""
    if not title:
        return None
    iso = _ISO_PREFIX.match(title)
    if iso:
        return _valid_parts(
            int(iso.group('year')),
            int(iso.group('month')),
            int(iso.group('day')),
        )
    md = _MD_PREFIX.match(title)
    if md:
        return _valid_parts(None, int(md.group('month')), int(md.group('day')))
    return None


def _valid_parts(
    year: int | None, month: int, day: int
) -> tuple[int | None, int, int] | None:
    if year is not None:
        try:
            date(year, month, day)
        except ValueError:
            return None
        return (year, month, day)
    # 연도가 없으면 2월 29일도 형태로만 통과시킨다.
    try:
        date(2024, month, day)
    except ValueError:
        return None
    return (None, month, day)


def title_matches_day(title: str | None, day: date) -> bool | None:
    """True/False는 제목에 날짜가 있을 때. 날짜가 없으면 None."""
    parts = title_calendar_parts(title)
    if parts is None:
        return None
    year, month, day_num = parts
    if year is not None and year != day.year:
        return False
    return month == day.month and day_num == day.day


def created_on_day(created_at, day: date) -> bool:
    """만든 시각의 서울 달력 날짜가 day와 같은지."""
    if created_at is None or created_at == '':
        return False
    if isinstance(created_at, datetime):
        stamp = created_at
        if stamp.tzinfo is not None:
            stamp = stamp.astimezone(KOREA_TZ)
        return stamp.date() == day
    if isinstance(created_at, date):
        return created_at == day
    if isinstance(created_at, str):
        text = created_at.strip()
        if not text:
            return False
        if _OFFSET.search(text):
            try:
                parsed = datetime.fromisoformat(text.replace('Z', '+00:00'))
            except ValueError:
                return False
            if parsed.tzinfo is None:
                return False
            return parsed.astimezone(KOREA_TZ).date() == day
        matched = _NAIVE_STAMP.match(text)
        if not matched:
            return False
        try:
            return date(
                int(matched.group(1)),
                int(matched.group(2)),
                int(matched.group(3)),
            ) == day
        except ValueError:
            return False
    return False


def program_is_for_day(title: str | None, created_at, day: date) -> bool:
    """오늘의 헤드라인으로 써도 되는 프로그램인지."""
    titled = title_matches_day(title, day)
    if titled is True:
        return True
    if titled is False:
        return False
    return created_on_day(created_at, day)
