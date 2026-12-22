"""방·회차·출석 비즈니스 로직."""

from __future__ import annotations

import secrets
from datetime import date, datetime, timedelta
from typing import Any, Optional

from sqlalchemy.exc import IntegrityError

from config.database import db
from live_wod.models import CrewRoom, RoomAttendance, RoomParticipant, RoomSession
from live_wod.summary import (
    CSV_HEADER,
    build_csv,
    format_summary_text,
    today_status_label,
    track_label,
)
from live_wod.timeutil import as_utc, kst_today, now_ms, to_epoch_ms, utcnow
from live_wod.validate import TRACKS, is_dev_participant_key, is_track, normalize_nickname
from live_wod.wod_pool import resolve_day_index, snapshot_three_tracks
from utils.auth import get_current_user_id

ROOM_CODE_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'  # 0/o/1/l 제외
SAFETY_MEMBER_CAP = 100
FREE_HISTORY_DAYS = 7
PUBLIC_ORIGIN = 'https://www.wodybody.com'
STATE_RANK = {'none': 0, 'joined': 1, 'completed': 2}


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def invite_url(room_code: str) -> str:
    return f'{PUBLIC_ORIGIN}/r/{room_code}'


def host_url(room_code: str, host_token: str) -> str:
    return f'{PUBLIC_ORIGIN}/host/rooms/{room_code}#host_key={host_token}'


def generate_room_code() -> str:
    for _ in range(20):
        code = ''.join(secrets.choice(ROOM_CODE_ALPHABET) for _ in range(8))
        if CrewRoom.query.filter_by(room_code=code).first() is None:
            return code
    raise ApiError(500, 'room_code_exhausted', '방 코드를 만들지 못했습니다')


def get_room_or_404(code: str) -> CrewRoom:
    room = CrewRoom.query.filter_by(room_code=(code or '').strip().lower()).first()
    if room is None or room.archived_at is not None:
        raise ApiError(404, 'room_not_found', '방을 찾을 수 없습니다')
    return room


def derived_status(session: Optional[RoomSession], now: Optional[datetime] = None) -> Optional[str]:
    if session is None:
        return None
    if session.status == 'ended' or session.ended_at is not None:
        return 'ended'
    started = as_utc(session.started_at)
    if started is None:
        return 'waiting'
    current = as_utc(now or utcnow())
    countdown = int(session.countdown_sec or 0)
    countdown_start = started - timedelta(seconds=countdown)
    if current < countdown_start:
        return 'waiting'
    if current < started:
        return 'countdown'
    return 'running'


def today_session(room_id: int, day: Optional[date] = None) -> Optional[RoomSession]:
    return RoomSession.query.filter_by(
        room_id=room_id, session_date=day or kst_today()
    ).first()


def ensure_today_waiting_session(room: CrewRoom) -> RoomSession:
    """오늘(KST) 회차가 없으면 waiting 세션을 만들고 커밋한다."""
    existing = today_session(room.id)
    if existing:
        return existing
    session = create_or_get_today_session(room, None, None, 10)
    db.session.commit()
    return session


def canonical_participant(participant: RoomParticipant) -> RoomParticipant:
    seen = set()
    current = participant
    while current.merged_into_participant_id and current.id not in seen:
        seen.add(current.id)
        nxt = db.session.get(RoomParticipant, current.merged_into_participant_id)
        if nxt is None:
            break
        current = nxt
    return current


def canonical_id_map(room_id: int) -> dict[int, int]:
    rows = RoomParticipant.query.filter_by(room_id=room_id).all()
    mapping = {}
    for row in rows:
        mapping[row.id] = canonical_participant(row).id
    return mapping


def resolve_participant_key(body_key: Any) -> str:
    user_id = get_current_user_id()
    if user_id:
        return f'user:{int(user_id)}'
    if isinstance(body_key, str) and body_key.startswith('user:'):
        raise ApiError(400, 'invalid_participant_key', '로그인하지 않은 요청은 기기 키만 사용할 수 있습니다')
    if not is_dev_participant_key(body_key):
        raise ApiError(400, 'invalid_participant_key', '참가자 키가 올바르지 않습니다')
    return body_key


def upsert_participant(room: CrewRoom, key: str, nickname: Optional[str], *, update_nickname: bool) -> RoomParticipant:
    now = utcnow()
    existing = RoomParticipant.query.filter_by(room_id=room.id, participant_key=key).first()
    if existing:
        existing.last_seen_at = now
        if update_nickname and nickname and not existing.nickname:
            existing.nickname = nickname
        return canonical_participant(existing)

    if nickname is None:
        nickname = '멤버'
    active_count = (
        RoomParticipant.query.filter_by(room_id=room.id)
        .filter(RoomParticipant.merged_into_participant_id.is_(None))
        .count()
    )
    if active_count >= SAFETY_MEMBER_CAP:
        raise ApiError(409, 'room_full', '방 인원이 가득 찼습니다')

    participant = RoomParticipant(
        room_id=room.id,
        participant_key=key,
        nickname=nickname,
        first_seen_at=now,
        last_seen_at=now,
    )
    db.session.add(participant)
    db.session.flush()
    return participant


def attendance_state(row: Optional[RoomAttendance]) -> str:
    if row is None:
        return 'none'
    if row.completed_at is not None:
        return 'completed'
    return 'joined'


def rolled_attendance_for_session(session: RoomSession) -> dict[int, dict[str, Any]]:
    """대표 참가자 ID → 합산 출석."""
    mapping = canonical_id_map(session.room_id)
    rows = RoomAttendance.query.filter_by(session_id=session.id).all()
    rolled: dict[int, dict[str, Any]] = {}
    for row in rows:
        canon = mapping.get(row.participant_id, row.participant_id)
        state = attendance_state(row)
        current = rolled.get(canon)
        if current is None:
            rolled[canon] = {
                'participant_id': canon,
                'track': row.track,
                'state': state,
                'joined_at': row.joined_at,
                'completed_at': row.completed_at,
                'result_seconds': row.result_seconds,
                'adjusted_by_host': bool(row.adjusted_by_host),
            }
            continue
        if STATE_RANK[state] > STATE_RANK[current['state']]:
            current['state'] = state
            current['track'] = row.track
            current['completed_at'] = row.completed_at
            current['result_seconds'] = row.result_seconds
        joined = as_utc(row.joined_at)
        prev_joined = as_utc(current['joined_at'])
        if joined and prev_joined and joined < prev_joined:
            current['joined_at'] = row.joined_at
        if row.adjusted_by_host:
            current['adjusted_by_host'] = True
    return rolled


def public_session_payload(session: RoomSession) -> dict[str, Any]:
    status = derived_status(session)
    wod = session.wod_snapshot_json or {}
    public_wod = {}
    for track in TRACKS:
        item = wod.get(track) if isinstance(wod, dict) else None
        if isinstance(item, dict):
            public_wod[track] = item
    return {
        'id': session.id,
        'session_date': session.session_date.isoformat(),
        'status': status,
        'countdown_sec': session.countdown_sec,
        'started_at_ms': to_epoch_ms(session.started_at),
        'ended_at_ms': to_epoch_ms(session.ended_at),
        'wod': public_wod,
    }


def active_snapshot(room: CrewRoom) -> dict[str, Any]:
    session = ensure_today_waiting_session(room)
    rolled = rolled_attendance_for_session(session) if session else {}
    participants_out = []
    nicknames = {
        p.id: p.nickname
        for p in RoomParticipant.query.filter_by(room_id=room.id).all()
    }
    for pid, info in rolled.items():
        participants_out.append({
            'nickname': nicknames.get(pid, ''),
            'track': info['track'],
            'completed': info['state'] == 'completed',
        })
    joined = len(rolled)
    completed = sum(1 for info in rolled.values() if info['state'] == 'completed')
    status = derived_status(session) if session else 'none'
    version = (
        f"{session.id if session else 0}:{status}:{joined}:{completed}:"
        f"{max((a.id for a in RoomAttendance.query.filter_by(room_id=room.id).all()), default=0)}"
    )
    return {
        'room': {'title': room.title, 'schedule_note': room.schedule_note},
        'session': public_session_payload(session) if session else None,
        'counts': {'joined': joined, 'completed': completed},
        'participants': participants_out,
        'version': version,
        'server_now_ms': now_ms(),
    }


def create_or_get_today_session(
    room: CrewRoom,
    wod_source: Optional[str],
    pool_day: Optional[int],
    countdown_sec: int,
) -> RoomSession:
    day = kst_today()
    existing = today_session(room.id, day)
    if existing:
        return existing

    source = wod_source or room.default_wod_mode or 'today_auto'
    if source == 'custom':
        raise ApiError(400, 'custom_wod_not_available', '커스텀 WOD는 아직 사용할 수 없습니다')
    if source not in ('today_auto', 'pool_day'):
        raise ApiError(400, 'invalid_wod_source', 'WOD 출처가 올바르지 않습니다')
    chosen_pool_day = pool_day if pool_day is not None else room.default_pool_day
    try:
        day_index = resolve_day_index(source, chosen_pool_day, day)
        snapshot = snapshot_three_tracks(day_index)
    except ValueError as exc:
        raise ApiError(400, str(exc), '풀 날짜가 올바르지 않습니다') from exc

    session = RoomSession(
        room_id=room.id,
        session_date=day,
        wod_source=source,
        wod_snapshot_json=snapshot,
        status='waiting',
        countdown_sec=countdown_sec,
    )
    db.session.add(session)
    try:
        db.session.flush()
    except IntegrityError:
        db.session.rollback()
        existing = today_session(room.id, day)
        if existing:
            return existing
        raise
    return session


def start_session(session: RoomSession, countdown_sec: int, allow_restart: bool = False) -> RoomSession:
    status = derived_status(session)
    if status == 'ended':
        if not allow_restart:
            raise ApiError(409, 'already_ended', '이미 종료된 회차입니다')
        now = utcnow()
        session.ended_at = None
        session.countdown_sec = countdown_sec
        session.started_at = now + timedelta(seconds=countdown_sec)
        session.status = 'countdown'
        return session
    if status in ('countdown', 'running') or session.started_at is not None:
        raise ApiError(409, 'session_already_started', '이미 시작된 회차입니다')
    now = utcnow()
    session.countdown_sec = countdown_sec
    session.started_at = now + timedelta(seconds=countdown_sec)
    session.status = 'countdown'
    return session


def end_session(session: RoomSession) -> RoomSession:
    if session.status == 'ended' or session.ended_at is not None:
        return session
    session.status = 'ended'
    session.ended_at = utcnow()
    return session


def join_session(room: CrewRoom, session: RoomSession, key: str, nickname: str, track: str) -> dict[str, Any]:
    if derived_status(session) == 'ended':
        raise ApiError(409, 'session_ended', '종료된 회차에는 입장할 수 없습니다')
    if not is_track(track):
        raise ApiError(400, 'invalid_track', '트랙은 starter, bodyweight, dumbbell 중 하나여야 합니다')

    participant = upsert_participant(room, key, nickname, update_nickname=False)
    # 재입장은 저장된 닉네임을 유지한다.
    row = RoomAttendance.query.filter_by(session_id=session.id, participant_id=participant.id).first()
    now = utcnow()
    if row is None:
        row = RoomAttendance(
            session_id=session.id,
            room_id=room.id,
            participant_id=participant.id,
            track=track,
            joined_at=now,
        )
        db.session.add(row)
    else:
        row.track = track
    participant.last_seen_at = now
    db.session.commit()
    return {
        'participant_id': participant.id,
        'nickname': participant.nickname,
        'track': row.track,
        'joined_at_ms': to_epoch_ms(row.joined_at),
        'completed_at_ms': to_epoch_ms(row.completed_at),
        'server_now_ms': now_ms(),
    }


def complete_session(
    room: CrewRoom,
    session: RoomSession,
    key: str,
    nickname: Optional[str],
    track: Optional[str],
) -> dict[str, Any]:
    status = derived_status(session)
    if status == 'ended':
        raise ApiError(409, 'session_ended', '종료된 회차입니다')
    started = as_utc(session.started_at)
    now = utcnow()
    if started is None or now < started:
        raise ApiError(409, 'not_started', '아직 운동이 시작되지 않았습니다')

    chosen_track = track if is_track(track) else 'bodyweight'
    participant = upsert_participant(room, key, nickname, update_nickname=False)
    row = RoomAttendance.query.filter_by(session_id=session.id, participant_id=participant.id).first()
    if row is not None and row.completed_at is not None:
        return {
            'completed_at_ms': to_epoch_ms(row.completed_at),
            'result_seconds': row.result_seconds,
            'already_completed': True,
            'server_now_ms': now_ms(),
        }

    if row is None:
        row = RoomAttendance(
            session_id=session.id,
            room_id=room.id,
            participant_id=participant.id,
            track=chosen_track,
            joined_at=now,
        )
        db.session.add(row)

    row.completed_at = now
    delta = (as_utc(row.completed_at) - started).total_seconds()
    row.result_seconds = max(0, int(delta))
    participant.last_seen_at = now
    db.session.commit()
    return {
        'completed_at_ms': to_epoch_ms(row.completed_at),
        'result_seconds': row.result_seconds,
        'already_completed': False,
        'server_now_ms': now_ms(),
    }


def _history_window(room: CrewRoom, requested_days: int) -> tuple[int, bool]:
    days = max(1, min(int(requested_days or FREE_HISTORY_DAYS), 31))
    limited = False
    if room.plan_tier == 'free':
        if days > FREE_HISTORY_DAYS:
            days = FREE_HISTORY_DAYS
        limited = True
    return days, limited


def today_payload(room: CrewRoom, session: Optional[RoomSession], day: date) -> dict[str, Any]:
    if session is None:
        return {
            'session_date': day.isoformat(),
            'joined': 0,
            'completed': 0,
            'rows': [],
        }
    rolled = rolled_attendance_for_session(session)
    nicknames = {p.id: p.nickname for p in RoomParticipant.query.filter_by(room_id=room.id).all()}
    rows = []
    for pid, info in sorted(rolled.items(), key=lambda item: nicknames.get(item[0], '')):
        rows.append({
            'participant_id': pid,
            'nickname': nicknames.get(pid, ''),
            'track': info['track'],
            'state': info['state'],
            'status': info['state'],
            'result_seconds': info['result_seconds'],
            'adjusted_by_host': info['adjusted_by_host'],
        })
    joined = len(rows)
    completed = sum(1 for row in rows if row['state'] == 'completed')
    return {
        'session_date': day.isoformat(),
        'joined': joined,
        'completed': completed,
        'rows': rows,
    }


def attendance_report(room: CrewRoom, day: date, days: int) -> dict[str, Any]:
    if day == kst_today():
        ensure_today_waiting_session(room)
    window_days, history_limited = _history_window(room, days)
    today = kst_today()
    oldest = today - timedelta(days=FREE_HISTORY_DAYS - 1) if room.plan_tier == 'free' else None
    if oldest and day < oldest:
        day = oldest
    dates = []
    end = day
    start = end - timedelta(days=window_days - 1)
    if oldest and start < oldest:
        start = oldest
    cursor = start
    while cursor <= end:
        dates.append(cursor)
        cursor += timedelta(days=1)

    sessions = {
        s.session_date: s
        for s in RoomSession.query.filter(
            RoomSession.room_id == room.id,
            RoomSession.session_date.in_(dates),
        ).all()
    }
    members = (
        RoomParticipant.query.filter_by(room_id=room.id)
        .filter(RoomParticipant.merged_into_participant_id.is_(None))
        .order_by(RoomParticipant.nickname.asc())
        .all()
    )
    member_count = len(members)
    rolled_by_date: dict[date, dict[int, dict[str, Any]]] = {}
    for d in dates:
        session = sessions.get(d)
        rolled_by_date[d] = rolled_attendance_for_session(session) if session else {}

    week_rows = []
    completed_marks = 0
    joined_marks = 0
    for member in members:
        marks = []
        for d in dates:
            info = rolled_by_date[d].get(member.id)
            mark = info['state'] if info else 'none'
            marks.append(mark)
            if mark in ('joined', 'completed'):
                joined_marks += 1
            if mark == 'completed':
                completed_marks += 1
        today_info = rolled_by_date.get(day, {}).get(member.id)
        latest_track = today_info['track'] if today_info else None
        if latest_track is None:
            for d in reversed(dates):
                info = rolled_by_date[d].get(member.id)
                if info and info.get('track'):
                    latest_track = info['track']
                    break
        today_mark = today_info['state'] if today_info else 'none'
        week_rows.append({
            'participant_id': member.id,
            'nickname': member.nickname,
            'marks': marks,
            'track': latest_track,
            'status': 'absent' if today_mark == 'none' else today_mark,
        })
    completion_rate = (completed_marks / joined_marks) if joined_marks else 0.0

    today_session_row = sessions.get(day) or today_session(room.id, day)
    today_data = today_payload(room, today_session_row, day)

    last_joined: dict[int, date] = {}
    all_sessions = RoomSession.query.filter_by(room_id=room.id).all()
    session_by_id = {s.id: s for s in all_sessions}
    mapping = canonical_id_map(room.id)
    for row in RoomAttendance.query.filter_by(room_id=room.id).all():
        session = session_by_id.get(row.session_id)
        if session is None:
            continue
        canon = mapping.get(row.participant_id, row.participant_id)
        prev = last_joined.get(canon)
        if prev is None or session.session_date > prev:
            last_joined[canon] = session.session_date

    today_joined_ids = set(rolled_by_date.get(day, {}).keys())
    absent = []
    for member in members:
        if member.id in today_joined_ids:
            continue
        last = last_joined.get(member.id)
        absent.append({
            'participant_id': member.id,
            'nickname': member.nickname,
            'last_joined_date': last.isoformat() if last else None,
        })

    csv_rows = []
    for week_row in week_rows:
        marks = week_row['marks']
        attended = sum(1 for mark in marks if mark in ('joined', 'completed'))
        completed_days = sum(1 for mark in marks if mark == 'completed')
        rate = int(round((completed_days / attended) * 100)) if attended else 0
        csv_rows.append([
            week_row['nickname'],
            track_label(week_row.get('track')),
            today_status_label('none' if week_row['status'] == 'absent' else week_row['status']),
            str(attended),
            str(completed_days),
            f'{rate}%',
        ])

    summary = format_summary_text(
        room.title,
        day,
        today_data['joined'],
        today_data['completed'],
        completion_rate,
        invite_url(room.room_code),
    )
    return {
        'today': today_data,
        'week': {
            'dates': [d.isoformat() for d in dates],
            'completion_rate': round(completion_rate, 4),
            'rows': week_rows,
        },
        'absent_recent': absent,
        'summary_text': summary,
        'csv': build_csv(CSV_HEADER, csv_rows),
        'limits': {
            'plan_tier': room.plan_tier,
            'max_members': room.max_members,
            'member_count': member_count,
            'over_free_limit': room.plan_tier == 'free' and member_count > room.max_members,
            'history_days': window_days,
            'history_limited': history_limited,
        },
        'server_now_ms': now_ms(),
    }


def merge_participants(room: CrewRoom, source_id: int, target_id: int) -> dict[str, Any]:
    if source_id == target_id:
        raise ApiError(400, 'cannot_merge_self', '같은 참가자끼리는 병합할 수 없습니다')
    source = RoomParticipant.query.filter_by(id=source_id, room_id=room.id).first()
    target = RoomParticipant.query.filter_by(id=target_id, room_id=room.id).first()
    if source is None or target is None:
        raise ApiError(404, 'participant_not_found', '참가자를 찾을 수 없습니다')
    if source.merged_into_participant_id or target.merged_into_participant_id:
        raise ApiError(409, 'already_merged', '이미 병합된 참가자입니다')
    source.merged_into_participant_id = target.id
    db.session.commit()
    session = today_session(room.id)
    return today_payload(room, session, kst_today())


def adjust_attendance(room: CrewRoom, session_id: int, participant_id: int, state: str) -> dict[str, Any]:
    if state not in ('joined', 'completed', 'none'):
        raise ApiError(400, 'invalid_state', '상태는 joined, completed, none 중 하나여야 합니다')
    session = RoomSession.query.filter_by(id=session_id, room_id=room.id).first()
    participant = RoomParticipant.query.filter_by(id=participant_id, room_id=room.id).first()
    if session is None or participant is None:
        raise ApiError(404, 'not_found', '회차 또는 참가자를 찾을 수 없습니다')
    canon = canonical_participant(participant)
    row = RoomAttendance.query.filter_by(session_id=session.id, participant_id=canon.id).first()
    now = utcnow()
    if state == 'none':
        if row is not None:
            db.session.delete(row)
        db.session.commit()
        return today_payload(room, today_session(room.id), kst_today())

    if row is None:
        row = RoomAttendance(
            session_id=session.id,
            room_id=room.id,
            participant_id=canon.id,
            track='bodyweight',
            joined_at=now,
        )
        db.session.add(row)
    row.adjusted_by_host = True
    if state == 'joined':
        row.completed_at = None
        row.result_seconds = None
    else:
        if row.completed_at is None:
            row.completed_at = now
        started = as_utc(session.started_at) or as_utc(row.joined_at) or now
        row.result_seconds = max(0, int((as_utc(row.completed_at) - started).total_seconds()))
    db.session.commit()
    return today_payload(room, today_session(room.id), kst_today())
