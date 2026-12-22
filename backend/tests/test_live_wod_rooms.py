"""A안 방 REST API: 정상 흐름, 권한 분리, 멱등, 병합, 한도."""

from __future__ import annotations

import hashlib
import json
import uuid
from pathlib import Path

import pytest
from sqlalchemy import event, text
from sqlalchemy.engine import Engine

from app import app
from config.database import db
from live_wod.models import CrewRoom, RoomAttendance, RoomParticipant, RoomSession
from live_wod.privacy import delete_participant, delete_room
from live_wod.rate_limit import reset_rate_limits
from live_wod.summary import neutralize_csv_cell
from live_wod.timeutil import utcnow
from live_wod.wod_pool import pool_json_paths
from models.user import Users
from utils.token import generate_access_token


@event.listens_for(Engine, 'connect')
def _sqlite_fk(dbapi_connection, _connection_record):
    module = getattr(dbapi_connection.__class__, '__module__', '')
    if module.startswith('sqlite3'):
        cursor = dbapi_connection.cursor()
        cursor.execute('PRAGMA foreign_keys=ON')
        cursor.close()


@pytest.fixture(autouse=True)
def _reset_limits():
    reset_rate_limits()
    yield
    reset_rate_limits()


def _dev_key() -> str:
    return f'dev:{uuid.uuid4()}'


def _create_room(client, title='아침 6시 홈트방', **extra):
    body = {'title': title, 'schedule_note': '월수금 06:00', 'default_wod_mode': 'today_auto'}
    body.update(extra)
    resp = client.post('/api/rooms', json=body)
    assert resp.status_code == 201, resp.get_json()
    return resp.get_json()


def _host_headers(token: str) -> dict:
    return {'Authorization': f'Bearer {token}'}


def _create_session(client, code, token, action='create', countdown_sec=0, **extra):
    body = {'action': action, 'wod_source': 'today_auto', 'countdown_sec': countdown_sec}
    body.update(extra)
    return client.post(
        f'/api/rooms/{code}/sessions',
        json=body,
        headers=_host_headers(token),
    )


def test_migration_sql_is_idempotent_and_has_rollback():
    sql_path = Path(__file__).resolve().parents[1] / 'migrations' / 'add_plan_a_room_tables.sql'
    text_sql = sql_path.read_text(encoding='utf-8')
    for table in ('crew_rooms', 'room_sessions', 'room_participants', 'room_attendance'):
        assert f'CREATE TABLE IF NOT EXISTS {table}' in text_sql
    assert 'DROP TABLE IF EXISTS room_attendance' in text_sql
    assert 'host_token_hash' in text_sql
    assert "track IN ('starter','bodyweight','dumbbell')" in text_sql


def test_wod_pool_backend_copy_matches_frontend_source():
    backend_copy, frontend_source = pool_json_paths()
    assert backend_copy.is_file()
    assert frontend_source.is_file()
    assert backend_copy.read_bytes() == frontend_source.read_bytes()


def test_create_room_returns_token_once_and_stores_hash_only(client):
    data = _create_room(client)
    assert data['room_code']
    assert len(data['room_code']) == 8
    assert data['invite_url'] == f"https://www.wodybody.com/r/{data['room_code']}"
    assert data['host_url'].startswith(
        f"https://www.wodybody.com/host/rooms/{data['room_code']}#host_key="
    )
    assert data['host_token']
    assert data['plan_tier'] == 'free'
    assert data['max_members'] == 10
    assert 'server_now_ms' in data

    with app.app_context():
        room = CrewRoom.query.filter_by(room_code=data['room_code']).first()
        assert room is not None
        digest = hashlib.sha256(data['host_token'].encode('utf-8')).hexdigest()
        assert room.host_token_hash == digest
        assert data['host_token'] not in (room.host_token_hash or '')
        dumped = json.dumps({
            'code': room.room_code,
            'hash': room.host_token_hash,
            'title': room.title,
        })
        assert data['host_token'] not in dumped


def test_create_room_rejects_custom_wod(client):
    resp = client.post('/api/rooms', json={
        'title': '커스텀방',
        'default_wod_mode': 'custom',
    })
    assert resp.status_code == 400
    assert resp.get_json()['error'] == 'custom_wod_not_available'


def test_create_room_saves_host_user_id_when_logged_in(client, user_id):
    with app.app_context():
        token = generate_access_token(user_id)
    resp = client.post(
        '/api/rooms',
        json={'title': '로그인 방'},
        headers=_host_headers(token),
    )
    assert resp.status_code == 201
    code = resp.get_json()['room_code']
    with app.app_context():
        room = CrewRoom.query.filter_by(room_code=code).first()
        assert room.host_user_id == user_id


def test_active_hides_history_and_supports_since(client):
    room = _create_room(client)
    code = room['room_code']
    empty = client.get(f'/api/rooms/{code}/active')
    assert empty.status_code == 200
    body = empty.get_json()
    assert body['session'] is not None
    assert body['session']['status'] == 'waiting'
    assert body['session']['id']
    assert body['room']['title'] == '아침 6시 홈트방'
    assert 'absent_recent' not in body
    assert 'week' not in body
    assert 'summary_text' not in body
    assert 'today' not in body
    version = body['version']
    unchanged = client.get(f'/api/rooms/{code}/active?since={version}')
    assert unchanged.status_code == 200
    assert unchanged.get_json()['unchanged'] is True
    assert 'participants' not in unchanged.get_json()


def test_session_create_start_end_and_already_started(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']

    created = _create_session(client, code, token, action='create', countdown_sec=10)
    assert created.status_code == 200
    session = created.get_json()['session']
    assert session['status'] == 'waiting'
    session_id = session['id']

    with app.app_context():
        row = db.session.get(RoomSession, session_id)
        snapshot = row.wod_snapshot_json
        assert set(snapshot) >= {'starter', 'bodyweight', 'dumbbell'}
        original_title = snapshot['starter']['title']

    started = _create_session(client, code, token, action='start', countdown_sec=10)
    assert started.status_code == 200
    started_body = started.get_json()['session']
    assert started_body['status'] == 'countdown'
    assert started_body['started_at_ms'] is not None

    again = _create_session(client, code, token, action='start', countdown_sec=10)
    assert again.status_code == 409
    assert again.get_json()['error'] == 'session_already_started'

    ended = _create_session(client, code, token, action='end')
    assert ended.status_code == 200
    assert ended.get_json()['session']['status'] == 'ended'

    with app.app_context():
        row = db.session.get(RoomSession, session_id)
        row.wod_snapshot_json = dict(row.wod_snapshot_json)
        assert row.wod_snapshot_json['starter']['title'] == original_title


def test_join_complete_idempotent_and_conflicts(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    created = _create_session(client, code, token, action='create', countdown_sec=0)
    session_id = created.get_json()['session']['id']
    key = _dev_key()

    bad_track = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': key, 'nickname': '하늘', 'track': 'rx'},
    )
    assert bad_track.status_code == 400
    assert bad_track.get_json()['error'] == 'invalid_track'

    joined = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': key, 'nickname': '하늘', 'track': 'starter'},
    )
    assert joined.status_code == 200
    first = joined.get_json()
    assert first['nickname'] == '하늘'
    assert first['track'] == 'starter'
    pid = first['participant_id']

    rejoin = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': key, 'nickname': '다른이름', 'track': 'dumbbell'},
    )
    assert rejoin.status_code == 200
    again = rejoin.get_json()
    assert again['participant_id'] == pid
    assert again['nickname'] == '하늘'
    assert again['track'] == 'dumbbell'

    too_early = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': key},
    )
    assert too_early.status_code == 409
    assert too_early.get_json()['error'] == 'not_started'

    started = _create_session(client, code, token, action='start', countdown_sec=0)
    assert started.status_code == 200

    done = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': key},
    )
    assert done.status_code == 200
    done_body = done.get_json()
    assert done_body['already_completed'] is False
    assert done_body['result_seconds'] is not None
    assert done_body['result_seconds'] >= 0

    done_again = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': key},
    )
    assert done_again.status_code == 200
    assert done_again.get_json()['already_completed'] is True
    assert done_again.get_json()['result_seconds'] == done_body['result_seconds']

    ended = _create_session(client, code, token, action='end')
    assert ended.status_code == 200
    late = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '지각', 'track': 'starter'},
    )
    assert late.status_code == 409
    assert late.get_json()['error'] == 'session_ended'


def test_complete_without_join_creates_attendance(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    created = _create_session(client, code, token, action='start', countdown_sec=0)
    session_id = created.get_json()['session']['id']
    key = _dev_key()
    resp = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': key, 'nickname': '바로완료', 'track': 'bodyweight'},
    )
    assert resp.status_code == 200
    with app.app_context():
        row = RoomAttendance.query.filter_by(session_id=session_id).one()
        assert row.completed_at is not None
        assert row.joined_at is not None
        assert abs((row.joined_at - row.completed_at).total_seconds()) < 2


def test_host_auth_separation(client, user_id):
    room = _create_room(client)
    other = _create_room(client, title='다른방')
    code = room['room_code']

    no_auth = client.get(f'/api/host/rooms/{code}/attendance')
    assert no_auth.status_code == 401

    invite_only = client.post(
        f'/api/rooms/{code}/sessions',
        json={'action': 'create'},
    )
    assert invite_only.status_code == 401

    query = client.get(
        f'/api/host/rooms/{code}/attendance?host_key={room["host_token"]}'
    )
    assert query.status_code == 401
    assert query.get_json()['error'] == 'host_key_query_rejected'

    wrong = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(other['host_token']),
    )
    assert wrong.status_code == 403

    ok = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(room['host_token']),
    )
    assert ok.status_code == 200

    with app.app_context():
        stranger = Users(email='other@example.com', name='Other')
        stranger.set_password('secret123')
        db.session.add(stranger)
        db.session.commit()
        stranger_id = stranger.id
        stranger_token = generate_access_token(stranger_id)
        owner_token = generate_access_token(user_id)

    stranger_resp = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(stranger_token),
    )
    assert stranger_resp.status_code == 403

    created = client.post(
        '/api/rooms',
        json={'title': '로그인방장'},
        headers=_host_headers(owner_token),
    )
    owned_code = created.get_json()['room_code']
    owner_ok = client.get(
        f'/api/host/rooms/{owned_code}/attendance',
        headers=_host_headers(owner_token),
    )
    assert owner_ok.status_code == 200


def test_attendance_summary_csv_and_free_limits(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    created = _create_session(client, code, token, action='start', countdown_sec=0)
    session_id = created.get_json()['session']['id']

    keys = []
    for i in range(11):
        key = _dev_key()
        keys.append(key)
        nick = '=HACK' if i == 0 else f'멤버{i}'
        resp = client.post(
            f'/api/rooms/{code}/sessions/{session_id}/join',
            json={'participant_key': key, 'nickname': nick, 'track': 'starter'},
        )
        assert resp.status_code == 200, resp.get_json()

    client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': keys[1]},
    )

    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    )
    assert report.status_code == 200
    body = report.get_json()
    assert body['today']['joined'] == 11
    assert body['limits']['over_free_limit'] is True
    assert body['limits']['history_limited'] is True
    assert body['limits']['history_days'] == 7
    summary = body['summary_text']
    assert '·' not in summary
    assert '→' not in summary
    assert '참여 11명' in summary
    csv_nicks = [row[0] for row in body['csv']['rows']]
    assert "'=HACK" in csv_nicks
    assert neutralize_csv_cell('+1') == "'+1"
    assert neutralize_csv_cell('-1') == "'-1"
    assert neutralize_csv_cell('@x') == "'@x"
    assert neutralize_csv_cell('\tcmd') == "'\tcmd"
    assert neutralize_csv_cell('\rcmd') == "'\rcmd"

    public = client.get(f'/api/rooms/{code}/active').get_json()
    assert 'absent_recent' not in public
    assert public['counts']['joined'] == 11


def test_eleventh_member_is_not_blocked(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    for i in range(11):
        resp = client.post(
            f'/api/rooms/{code}/sessions/{session_id}/join',
            json={'participant_key': _dev_key(), 'nickname': f'n{i}', 'track': 'bodyweight'},
        )
        assert resp.status_code == 200


def test_safety_cap_100_blocks_join(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    with app.app_context():
        room_row = CrewRoom.query.filter_by(room_code=code).first()
        now = utcnow()
        for i in range(100):
            db.session.add(RoomParticipant(
                room_id=room_row.id,
                participant_key=f'dev:{uuid.uuid4()}',
                nickname=f'p{i}',
                first_seen_at=now,
                last_seen_at=now,
            ))
        db.session.commit()
    blocked = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '초과', 'track': 'starter'},
    )
    assert blocked.status_code == 409
    assert blocked.get_json()['error'] == 'room_full'


def test_merge_and_host_adjustment(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='start', countdown_sec=0).get_json()['session']['id']

    a = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '하늘', 'track': 'starter'},
    ).get_json()
    b = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '하늘폰', 'track': 'dumbbell'},
    ).get_json()
    merge = client.patch(
        f'/api/host/rooms/{code}/participants/merge',
        json={
            'source_participant_id': b['participant_id'],
            'target_participant_id': a['participant_id'],
        },
        headers=_host_headers(token),
    )
    assert merge.status_code == 200
    today = merge.get_json()['today']
    ids = [row['participant_id'] for row in today['rows']]
    assert a['participant_id'] in ids
    assert b['participant_id'] not in ids

    self_merge = client.patch(
        f'/api/host/rooms/{code}/participants/merge',
        json={
            'source_participant_id': a['participant_id'],
            'target_participant_id': a['participant_id'],
        },
        headers=_host_headers(token),
    )
    assert self_merge.status_code == 400

    already = client.patch(
        f'/api/host/rooms/{code}/participants/merge',
        json={
            'source_participant_id': b['participant_id'],
            'target_participant_id': a['participant_id'],
        },
        headers=_host_headers(token),
    )
    assert already.status_code == 409
    assert already.get_json()['error'] == 'already_merged'

    adjust = client.patch(
        f'/api/host/rooms/{code}/participants/merge',
        json={
            'attendance': {
                'session_id': session_id,
                'participant_id': a['participant_id'],
                'state': 'completed',
            }
        },
        headers=_host_headers(token),
    )
    assert adjust.status_code == 200
    row = next(
        r for r in adjust.get_json()['today']['rows']
        if r['participant_id'] == a['participant_id']
    )
    assert row['state'] == 'completed'
    assert row['adjusted_by_host'] is True


def test_merge_other_room_participant_is_404(client):
    room_a = _create_room(client, title='A')
    room_b = _create_room(client, title='B')
    session_a = _create_session(
        client, room_a['room_code'], room_a['host_token'], action='create'
    ).get_json()['session']['id']
    session_b = _create_session(
        client, room_b['room_code'], room_b['host_token'], action='create'
    ).get_json()['session']['id']
    pa = client.post(
        f"/api/rooms/{room_a['room_code']}/sessions/{session_a}/join",
        json={'participant_key': _dev_key(), 'nickname': '에이', 'track': 'starter'},
    ).get_json()
    pb = client.post(
        f"/api/rooms/{room_b['room_code']}/sessions/{session_b}/join",
        json={'participant_key': _dev_key(), 'nickname': '비', 'track': 'starter'},
    ).get_json()
    resp = client.patch(
        f"/api/host/rooms/{room_a['room_code']}/participants/merge",
        json={
            'source_participant_id': pb['participant_id'],
            'target_participant_id': pa['participant_id'],
        },
        headers=_host_headers(room_a['host_token']),
    )
    assert resp.status_code == 404


def test_privacy_cascade_leaves_zero_rows(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    joined = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '삭제', 'track': 'starter'},
    ).get_json()

    with app.app_context():
        db.session.execute(text('PRAGMA foreign_keys=ON'))
        room_row = CrewRoom.query.filter_by(room_code=code).first()
        leftover_p = delete_participant(room_row.id, joined['participant_id'])
        assert leftover_p == {'room_participants': 0, 'room_attendance': 0}
        leftover_room = delete_room(room_row.id)
        assert leftover_room == {
            'crew_rooms': 0,
            'room_sessions': 0,
            'room_participants': 0,
            'room_attendance': 0,
        }


def test_nickname_validation(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    resp = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '   ', 'track': 'starter'},
    )
    assert resp.status_code == 400
    long_nick = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '가' * 21, 'track': 'starter'},
    )
    assert long_nick.status_code == 400


def test_logged_in_member_uses_server_user_key(client, user_id):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    with app.app_context():
        access = generate_access_token(user_id)
    resp = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': 'user:999', 'nickname': '로그인멤버', 'track': 'starter'},
        headers=_host_headers(access),
    )
    assert resp.status_code == 200
    with app.app_context():
        row = RoomParticipant.query.filter_by(nickname='로그인멤버').one()
        assert row.participant_key == f'user:{user_id}'


def test_unauthenticated_user_key_rejected(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = _create_session(client, code, token, action='create').get_json()['session']['id']
    resp = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': 'user:1', 'nickname': '위조', 'track': 'starter'},
    )
    assert resp.status_code == 400


def test_free_history_query_is_capped_at_seven_days(client):
    room = _create_room(client)
    report = client.get(
        f"/api/host/rooms/{room['room_code']}/attendance?days=30",
        headers=_host_headers(room['host_token']),
    )
    assert report.status_code == 200
    body = report.get_json()
    assert body['limits']['history_limited'] is True
    assert body['limits']['history_days'] == 7
    assert len(body['week']['dates']) == 7


def test_existing_health_route_unchanged(client):
    resp = client.get('/api/health')
    assert resp.status_code == 200
    assert resp.get_json()['status'] == 'healthy'


def test_active_get_or_creates_waiting_session_for_today(client):
    room = _create_room(client)
    code = room['room_code']
    first = client.get(f'/api/rooms/{code}/active')
    assert first.status_code == 200
    body = first.get_json()
    assert body['session'] is not None
    assert body['session']['status'] == 'waiting'
    assert body['session']['id']
    assert body['session']['wod']
    session_id = body['session']['id']

    again = client.get(f'/api/rooms/{code}/active')
    assert again.get_json()['session']['id'] == session_id
    assert again.get_json()['session']['status'] == 'waiting'


def test_prestart_join_is_visible_on_active_and_host_attendance(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    active = client.get(f'/api/rooms/{code}/active').get_json()
    session_id = active['session']['id']
    joined = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '하늘', 'track': 'starter'},
    )
    assert joined.status_code == 200

    snapshot = client.get(f'/api/rooms/{code}/active').get_json()
    assert snapshot['session']['status'] == 'waiting'
    assert snapshot['counts']['joined'] == 1
    assert snapshot['participants'][0]['nickname'] == '하늘'

    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    )
    assert report.status_code == 200
    body = report.get_json()
    assert body['today']['joined'] == 1
    assert body['today']['rows'][0]['nickname'] == '하늘'
    assert body['today']['rows'][0]['status'] == 'joined'
    assert body['today']['rows'][0]['track'] == 'starter'
    assert body['today']['rows'][0]['participant_id']


def test_host_start_preserves_prestart_attendance(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = client.get(f'/api/rooms/{code}/active').get_json()['session']['id']
    client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '민수', 'track': 'dumbbell'},
    )
    started = _create_session(client, code, token, action='start', countdown_sec=10)
    assert started.status_code == 200
    assert started.get_json()['session']['id'] == session_id
    assert started.get_json()['session']['status'] == 'countdown'

    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    ).get_json()
    assert report['today']['joined'] == 1
    assert report['today']['rows'][0]['nickname'] == '민수'


def test_restart_ended_session_requires_allow_restart(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    created = _create_session(client, code, token, action='start', countdown_sec=0)
    session_id = created.get_json()['session']['id']
    key = _dev_key()
    client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': key, 'nickname': '하늘', 'track': 'bodyweight'},
    )
    client.post(
        f'/api/rooms/{code}/sessions/{session_id}/complete',
        json={'participant_key': key},
    )
    ended = _create_session(client, code, token, action='end')
    assert ended.status_code == 200

    blocked = _create_session(client, code, token, action='start', countdown_sec=10)
    assert blocked.status_code == 409
    assert blocked.get_json()['error'] == 'already_ended'

    restarted = _create_session(
        client, code, token, action='start', countdown_sec=10, allow_restart=True
    )
    assert restarted.status_code == 200
    body = restarted.get_json()['session']
    assert body['id'] == session_id
    assert body['status'] == 'countdown'
    assert body['ended_at_ms'] is None

    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    ).get_json()
    assert report['today']['joined'] == 1
    assert report['today']['completed'] == 1
    assert report['today']['rows'][0]['nickname'] == '하늘'


def test_attendance_participant_fields_distinguish_duplicate_nicknames(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = client.get(f'/api/rooms/{code}/active').get_json()['session']['id']
    first = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '민수', 'track': 'starter'},
    ).get_json()
    second = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '민수', 'track': 'dumbbell'},
    ).get_json()

    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    ).get_json()
    rows = {row['participant_id']: row for row in report['today']['rows']}
    assert rows[first['participant_id']]['nickname'] == '민수'
    assert rows[first['participant_id']]['track'] == 'starter'
    assert rows[first['participant_id']]['status'] == 'joined'
    assert rows[second['participant_id']]['track'] == 'dumbbell'
    week_ids = {row['participant_id'] for row in report['week']['rows']}
    assert first['participant_id'] in week_ids
    assert second['participant_id'] in week_ids
    for row in report['week']['rows']:
        assert 'participant_id' in row
        assert 'nickname' in row
        assert 'track' in row
        assert row['status'] in ('completed', 'joined', 'absent')


def test_csv_is_rfc4180_comma_separated_with_track_column(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    session_id = client.get(f'/api/rooms/{code}/active').get_json()['session']['id']
    client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': _dev_key(), 'nickname': '하늘,별', 'track': 'dumbbell'},
    )
    report = client.get(
        f'/api/host/rooms/{code}/attendance',
        headers=_host_headers(token),
    ).get_json()
    csv_payload = report['csv']
    assert csv_payload['header'] == [
        '닉네임',
        '트랙',
        '오늘상태',
        '최근7일출석',
        '최근7일완주',
        '주간완주율',
    ]
    assert csv_payload['rows'][0][0] == '하늘,별'
    assert csv_payload['rows'][0][1] == '덤벨'
    text = csv_payload['text']
    assert text.splitlines()[0] == '닉네임,트랙,오늘상태,최근7일출석,최근7일완주,주간완주율'
    assert '"하늘,별"' in text
    assert '\t' not in text.splitlines()[0]
