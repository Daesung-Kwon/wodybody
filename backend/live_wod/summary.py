"""카톡 요약 텍스트와 CSV. 가운데점·화살표 없이 줄바꿈으로 나눈다."""

from __future__ import annotations

import csv
import io
from datetime import date
from typing import Iterable, Sequence

WEEKDAYS_KO = ('월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일')
CSV_INJECTION_PREFIXES = ('=', '+', '-', '@', '\t', '\r')
STATE_LABEL = {
    'completed': '완주',
    'joined': '참여',
    'none': '',
}
TRACK_LABEL = {
    'starter': '입문',
    'bodyweight': '맨몸',
    'dumbbell': '덤벨',
}
CSV_HEADER = ['닉네임', '트랙', '오늘상태', '최근7일출석', '최근7일완주', '주간완주율']


def neutralize_csv_cell(value: str) -> str:
    text = '' if value is None else str(value)
    if text[:1] in CSV_INJECTION_PREFIXES:
        return "'" + text
    return text


def format_summary_text(
    title: str,
    session_date: date,
    joined: int,
    completed: int,
    completion_rate: float,
    invite_url: str,
) -> str:
    weekday = WEEKDAYS_KO[session_date.weekday()]
    percent = int(round(completion_rate * 100))
    lines = [
        title,
        f'{session_date.month}월 {session_date.day}일 {weekday}',
        '',
        f'참여 {joined}명',
        f'완주 {completed}명',
        f'이번 주 완주율 {percent}%',
        '',
        '내일도 같은 링크에서 시작합니다',
        invite_url,
    ]
    text = '\n'.join(lines)
    if '·' in text or '→' in text:
        text = text.replace('·', ' ').replace('→', ' ')
    return text


def build_csv(header: Sequence[str], rows: Iterable[Sequence[str]]) -> dict:
    safe_header = [neutralize_csv_cell(col) for col in header]
    safe_rows = [[neutralize_csv_cell(cell) for cell in row] for row in rows]
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator='\n')
    writer.writerow(safe_header)
    writer.writerows(safe_rows)
    return {'header': safe_header, 'rows': safe_rows, 'text': buffer.getvalue().rstrip('\n')}


def mark_label(mark: str) -> str:
    return STATE_LABEL.get(mark, '')


def track_label(track: str | None) -> str:
    if not track:
        return ''
    return TRACK_LABEL.get(track, track)


def today_status_label(mark: str) -> str:
    if mark == 'completed':
        return '완주'
    if mark == 'joined':
        return '참여'
    return '미참여'
