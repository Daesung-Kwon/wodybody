"""A안 REST API. 방 생성·조회·진행과 방장 삭제를 포함한다."""

from __future__ import annotations

import os
import secrets

from flask import Blueprint, jsonify, request

from config.database import db
from live_wod.auth import authorize_host, sha256_hex
from live_wod.models import CrewRoom, RoomSession
from live_wod.privacy import delete_room
from live_wod.rate_limit import (
    COMPLETE_RATE_PER_MIN,
    CREATE_RATE_PER_MIN,
    DELETE_RATE_PER_MIN,
    JOIN_RATE_PER_MIN,
    rate_limited,
)
from live_wod.service import (
    ApiError,
    active_snapshot,
    adjust_attendance,
    attendance_report,
    complete_session,
    create_or_get_today_session,
    derived_status,
    end_session,
    generate_room_code,
    get_room_or_404,
    host_url,
    invite_url,
    join_session,
    merge_participants,
    public_session_payload,
    resolve_participant_key,
    start_session,
    today_session,
)
from live_wod.timeutil import kst_today, now_ms, parse_iso_date
from live_wod.validate import (
    is_track,
    normalize_nickname,
    normalize_schedule_note,
    normalize_title,
)
from utils.auth import get_current_user_id

bp = Blueprint('live_wod', __name__)


def _error(exc: ApiError):
    return jsonify({
        'error': exc.code,
        'message': exc.message,
        'server_now_ms': now_ms(),
    }), exc.status


def _json_error(status: int, code: str, message: str):
    return jsonify({
        'error': code,
        'message': message,
        'server_now_ms': now_ms(),
    }), status


def _direct_client_host() -> str:
    """Flask 의 직접 접속 주소. ASGI 의 request.client.host 에 해당한다."""
    host = (request.remote_addr or '').strip()
    return host or 'unknown'


def _trusted_proxy_hops() -> int:
    raw = os.environ.get('LIVE_WOD_TRUSTED_PROXY_HOPS', '1')
    try:
        hops = int(str(raw).strip())
    except (TypeError, ValueError):
        return 1
    return hops if hops >= 0 else 1


def _client_ip() -> str:
    """레이트리밋 키에 쓸 클라이언트 IP.

    신뢰 프록시가 오른쪽에 붙인 홉만 사용한다. 클라이언트가 왼쪽에 가짜
    X-Forwarded-For 를 붙여도 우회할 수 없다. hops=0 이거나 헤더가 없으면
    직접 접속 주소로 폴백한다.
    """
    hops = _trusted_proxy_hops()
    if hops == 0:
        return _direct_client_host()

    forwarded = request.headers.get('X-Forwarded-For', '')
    if not isinstance(forwarded, str) or not forwarded.strip():
        return _direct_client_host()

    parts = [part.strip() for part in forwarded.split(',') if part.strip()]
    if len(parts) < hops:
        return _direct_client_host()
    chosen = parts[-hops]
    return chosen or _direct_client_host()


def _require_host(room: CrewRoom):
    ok, status, code = authorize_host(room)
    if ok:
        return None
    message = '방장 권한이 필요합니다' if status == 401 else '이 방의 방장이 아닙니다'
    if code == 'host_key_query_rejected':
        message = '방장 키는 쿼리스트링으로 받을 수 없습니다'
    return _json_error(status or 401, code or 'unauthorized', message)


def _countdown_sec(raw) -> int:
    if raw is None:
        return 10
    try:
        value = int(raw)
    except (TypeError, ValueError):
        raise ApiError(400, 'invalid_countdown', '카운트다운 초가 올바르지 않습니다')
    if value < 0 or value > 60:
        raise ApiError(400, 'invalid_countdown', '카운트다운은 0초에서 60초 사이여야 합니다')
    return value


@bp.route('/api/rooms', methods=['POST'])
def create_room():
    if rate_limited(f'room-create:{_client_ip()}', CREATE_RATE_PER_MIN):
        return _json_error(429, 'rate_limited', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요')

    body = request.get_json(silent=True) or {}
    title = normalize_title(body.get('title'))
    if not title:
        return _json_error(400, 'invalid_title', '방 이름은 1자에서 80자까지입니다')

    schedule_note = None
    if body.get('schedule_note') not in (None, ''):
        schedule_note = normalize_schedule_note(body.get('schedule_note'))
        if schedule_note is None:
            return _json_error(400, 'invalid_schedule_note', '시작 시간 메모는 80자까지입니다')

    wod_mode = body.get('default_wod_mode') or 'today_auto'
    if wod_mode == 'custom':
        return _json_error(400, 'custom_wod_not_available', '커스텀 WOD는 아직 사용할 수 없습니다')
    if wod_mode not in ('today_auto', 'pool_day'):
        return _json_error(400, 'invalid_wod_mode', '오늘의 운동 설정이 올바르지 않습니다')

    pool_day = body.get('default_pool_day')
    if wod_mode == 'pool_day':
        try:
            pool_day = int(pool_day)
        except (TypeError, ValueError):
            return _json_error(400, 'invalid_pool_day', '풀 날짜는 1에서 30까지입니다')
        if pool_day < 1 or pool_day > 30:
            return _json_error(400, 'invalid_pool_day', '풀 날짜는 1에서 30까지입니다')
    else:
        pool_day = None

    host_token = secrets.token_urlsafe(32)
    room = CrewRoom(
        room_code=generate_room_code(),
        host_user_id=get_current_user_id(),
        host_token_hash=sha256_hex(host_token),
        title=title,
        schedule_note=schedule_note,
        default_wod_mode=wod_mode,
        default_pool_day=pool_day,
        plan_tier='free',
        max_members=10,
    )
    db.session.add(room)
    db.session.commit()
    return jsonify({
        'room_code': room.room_code,
        'invite_url': invite_url(room.room_code),
        'host_url': host_url(room.room_code, host_token),
        'host_token': host_token,
        'plan_tier': room.plan_tier,
        'max_members': room.max_members,
        'server_now_ms': now_ms(),
    }), 201


@bp.route('/api/rooms/<code>/active', methods=['GET'])
def get_active(code):
    try:
        room = get_room_or_404(code)
    except ApiError as exc:
        return _error(exc)
    snapshot = active_snapshot(room)
    since = request.args.get('since')
    if since and since == snapshot['version']:
        return jsonify({
            'unchanged': True,
            'version': snapshot['version'],
            'server_now_ms': snapshot['server_now_ms'],
        }), 200
    return jsonify(snapshot), 200


@bp.route('/api/rooms/<code>/sessions', methods=['POST'])
def mutate_session(code):
    try:
        room = get_room_or_404(code)
    except ApiError as exc:
        return _error(exc)
    denied = _require_host(room)
    if denied:
        return denied

    body = request.get_json(silent=True) or {}
    action = body.get('action')
    if action not in ('create', 'start', 'end'):
        return _json_error(400, 'invalid_action', 'action은 create, start, end 중 하나여야 합니다')

    try:
        countdown = _countdown_sec(body.get('countdown_sec'))
        wod_source = body.get('wod_source')
        pool_day = body.get('pool_day')
        if action == 'end':
            session = today_session(room.id)
            if session is None:
                raise ApiError(404, 'session_not_found', '오늘 회차가 없습니다')
            end_session(session)
        else:
            session = create_or_get_today_session(room, wod_source, pool_day, countdown)
            if action == 'start':
                start_session(session, countdown, allow_restart=bool(body.get('allow_restart')))
        db.session.commit()
    except ApiError as exc:
        db.session.rollback()
        return _error(exc)

    payload = public_session_payload(session)
    payload['status'] = derived_status(session)
    return jsonify({
        'session': {
            'id': session.id,
            'status': payload['status'],
            'started_at_ms': payload['started_at_ms'],
            'countdown_sec': session.countdown_sec,
            'session_date': payload['session_date'],
            'ended_at_ms': payload['ended_at_ms'],
        },
        'server_now_ms': now_ms(),
    }), 200


@bp.route('/api/rooms/<code>', methods=['DELETE'])
def delete_room_route(code):
    if rate_limited(f'room-delete:{_client_ip()}', DELETE_RATE_PER_MIN):
        return _json_error(429, 'rate_limited', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요')
    try:
        room = get_room_or_404(code)
    except ApiError as exc:
        return _error(exc)
    denied = _require_host(room)
    if denied:
        return denied

    leftover = delete_room(room.id)
    if leftover.get('crew_rooms', 0) != 0:
        return _json_error(500, 'delete_failed', '방을 삭제하지 못했습니다')
    return jsonify({
        'deleted': True,
        'room_code': code,
        'server_now_ms': now_ms(),
    }), 200


def _load_session(code: str, session_id: int):
    room = get_room_or_404(code)
    session = RoomSession.query.filter_by(id=session_id, room_id=room.id).first()
    if session is None:
        raise ApiError(404, 'session_not_found', '회차를 찾을 수 없습니다')
    return room, session


@bp.route('/api/rooms/<code>/sessions/<int:session_id>/join', methods=['POST'])
def join(code, session_id):
    if rate_limited(f'room-join:{_client_ip()}:{code}', JOIN_RATE_PER_MIN):
        return _json_error(429, 'rate_limited', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요')
    body = request.get_json(silent=True) or {}
    try:
        room, session = _load_session(code, session_id)
        nickname = normalize_nickname(body.get('nickname'))
        if not nickname:
            raise ApiError(400, 'invalid_nickname', '닉네임은 1자에서 20자까지입니다')
        track = body.get('track')
        if not is_track(track):
            raise ApiError(400, 'invalid_track', '트랙은 starter, bodyweight, dumbbell 중 하나여야 합니다')
        key = resolve_participant_key(body.get('participant_key'))
        payload = join_session(room, session, key, nickname, track)
    except ApiError as exc:
        db.session.rollback()
        return _error(exc)
    return jsonify(payload), 200


@bp.route('/api/rooms/<code>/sessions/<int:session_id>/complete', methods=['POST'])
def complete(code, session_id):
    if rate_limited(f'room-complete:{_client_ip()}:{code}', COMPLETE_RATE_PER_MIN):
        return _json_error(429, 'rate_limited', '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요')
    body = request.get_json(silent=True) or {}
    try:
        room, session = _load_session(code, session_id)
        key = resolve_participant_key(body.get('participant_key'))
        nickname = None
        if body.get('nickname') is not None:
            nickname = normalize_nickname(body.get('nickname'))
            if nickname is None:
                raise ApiError(400, 'invalid_nickname', '닉네임은 1자에서 20자까지입니다')
        payload = complete_session(room, session, key, nickname, body.get('track'))
    except ApiError as exc:
        db.session.rollback()
        return _error(exc)
    return jsonify(payload), 200


@bp.route('/api/host/rooms/<code>/attendance', methods=['GET'])
def host_attendance(code):
    try:
        room = get_room_or_404(code)
    except ApiError as exc:
        return _error(exc)
    denied = _require_host(room)
    if denied:
        return denied

    date_raw = request.args.get('date')
    day = parse_iso_date(date_raw) if date_raw else kst_today()
    if date_raw and day is None:
        return _json_error(400, 'invalid_date', '날짜는 YYYY-MM-DD 형식이어야 합니다')
    days_raw = request.args.get('days', '7')
    try:
        days = int(days_raw)
    except (TypeError, ValueError):
        return _json_error(400, 'invalid_days', 'days 값이 올바르지 않습니다')
    return jsonify(attendance_report(room, day, days)), 200


@bp.route('/api/host/rooms/<code>/participants/merge', methods=['PATCH'])
def host_merge(code):
    try:
        room = get_room_or_404(code)
    except ApiError as exc:
        return _error(exc)
    denied = _require_host(room)
    if denied:
        return denied

    body = request.get_json(silent=True) or {}
    try:
        if 'attendance' in body:
            adj = body.get('attendance') or {}
            try:
                session_id = int(adj.get('session_id'))
                participant_id = int(adj.get('participant_id'))
            except (TypeError, ValueError):
                raise ApiError(400, 'invalid_attendance', '출석 정정 값이 올바르지 않습니다')
            today = adjust_attendance(room, session_id, participant_id, adj.get('state'))
        else:
            try:
                source_id = int(body.get('source_participant_id'))
                target_id = int(body.get('target_participant_id'))
            except (TypeError, ValueError):
                raise ApiError(400, 'invalid_merge', '병합할 참가자 ID가 올바르지 않습니다')
            today = merge_participants(room, source_id, target_id)
    except ApiError as exc:
        db.session.rollback()
        return _error(exc)
    return jsonify({'today': today, 'server_now_ms': now_ms()}), 200
