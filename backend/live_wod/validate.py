"""입력 검증: 제목·닉네임·트랙·participant_key."""

from __future__ import annotations

import re
import unicodedata
from typing import Optional

TRACKS = ('starter', 'bodyweight', 'dumbbell')
WOD_MODES = ('today_auto', 'pool_day', 'custom')
DEV_KEY_RE = re.compile(
    r'^dev:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
)
USER_KEY_RE = re.compile(r'^user:\d+$')


def strip_controls(value: str) -> str:
    cleaned = []
    for ch in value:
        if unicodedata.category(ch)[0] == 'C':
            continue
        cleaned.append(ch)
    return ''.join(cleaned)


def normalize_title(raw) -> Optional[str]:
    if not isinstance(raw, str):
        return None
    text = strip_controls(raw).strip()
    if not text or len(text) > 80:
        return None
    return text


def normalize_schedule_note(raw) -> Optional[str]:
    if raw is None:
        return None
    if not isinstance(raw, str):
        return None
    text = strip_controls(raw).strip()
    if not text:
        return None
    if len(text) > 80:
        return None
    return text


def normalize_nickname(raw) -> Optional[str]:
    if not isinstance(raw, str):
        return None
    text = strip_controls(raw).strip()
    if not text or len(text) > 20:
        return None
    return text


def is_track(value) -> bool:
    return value in TRACKS


def is_dev_participant_key(value) -> bool:
    return isinstance(value, str) and bool(DEV_KEY_RE.match(value))
