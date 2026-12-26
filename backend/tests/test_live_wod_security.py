"""Live WOD 보안 하드닝: 레이트리밋 IP, 메모리 정리, 방 삭제 인가."""

from __future__ import annotations

import uuid

import pytest

from app import app
from live_wod.models import CrewRoom, RoomAttendance, RoomParticipant, RoomSession
from live_wod.rate_limit import CREATE_RATE_PER_MIN, DELETE_RATE_PER_MIN, reset_rate_limits
from live_wod import rate_limit as rate_limit_mod


@pytest.fixture(autouse=True)
def _reset_limits():
    reset_rate_limits()
    yield
    reset_rate_limits()


def _create_payload(title='보안방'):
    return {'title': title, 'schedule_note': '월수금 06:00', 'default_wod_mode': 'today_auto'}


def _create_room(client, title='보안방', **extra):
    body = _create_payload(title)
    body.update(extra)
    resp = client.post('/api/rooms', json=body)
    assert resp.status_code == 201, resp.get_json()
    return resp.get_json()


def _host_key_headers(token: str) -> dict:
    return {'X-Host-Key': token}


def test_xff_left_spoof_cannot_bypass_create_rate_limit(client):
    """왼쪽 위조 IP를 바꿔도 프록시가 붙인 말단 IP 기준으로 한도가 걸린다."""
    real_ip = '203.0.113.5'
    for i in range(CREATE_RATE_PER_MIN):
        spoofed = f'9.9.9.{i}'
        resp = client.post(
            '/api/rooms',
            json=_create_payload(f'스푸프{i}'),
            headers={'X-Forwarded-For': f'{spoofed}, {real_ip}'},
        )
        assert resp.status_code == 201, resp.get_json()

    blocked = client.post(
        '/api/rooms',
        json=_create_payload('스푸프초과'),
        headers={'X-Forwarded-For': f'8.8.8.8, {real_ip}'},
    )
    assert blocked.status_code == 429
    assert blocked.get_json()['error'] == 'rate_limited'

    other_client = client.post(
        '/api/rooms',
        json=_create_payload('다른실제IP'),
        headers={'X-Forwarded-For': '8.8.8.8, 198.51.100.20'},
    )
    assert other_client.status_code == 201, other_client.get_json()


def test_trusted_proxy_hops_zero_ignores_xff(client, monkeypatch):
    """LIVE_WOD_TRUSTED_PROXY_HOPS=0 이면 X-Forwarded-For 를 무시하고 직접 접속 IP를 쓴다."""
    monkeypatch.setenv('LIVE_WOD_TRUSTED_PROXY_HOPS', '0')
    for i in range(CREATE_RATE_PER_MIN):
        resp = client.post(
            '/api/rooms',
            json=_create_payload(f'홉제로{i}'),
            headers={'X-Forwarded-For': f'203.0.113.{i + 1}'},
            environ_base={'REMOTE_ADDR': '198.51.100.77'},
        )
        assert resp.status_code == 201, resp.get_json()

    blocked = client.post(
        '/api/rooms',
        json=_create_payload('홉제로초과'),
        headers={'X-Forwarded-For': '203.0.113.250'},
        environ_base={'REMOTE_ADDR': '198.51.100.77'},
    )
    assert blocked.status_code == 429
    assert blocked.get_json()['error'] == 'rate_limited'

    other_peer = client.post(
        '/api/rooms',
        json=_create_payload('다른피어'),
        headers={'X-Forwarded-For': '203.0.113.250'},
        environ_base={'REMOTE_ADDR': '198.51.100.88'},
    )
    assert other_peer.status_code == 201, other_peer.get_json()


def test_expired_rate_limit_keys_are_removed_from_memory(monkeypatch):
    clock = {'now': 1_000.0}
    monkeypatch.setattr(rate_limit_mod.time, 'time', lambda: clock['now'])

    assert rate_limit_mod.rate_limited('room-create:203.0.113.5', 10, window=1.0) is False
    assert 'room-create:203.0.113.5' in rate_limit_mod._hits

    clock['now'] = 1_002.0
    assert rate_limit_mod.rate_limited('room-create:198.51.100.20', 10, window=1.0) is False

    assert 'room-create:203.0.113.5' not in rate_limit_mod._hits
    assert 'room-create:198.51.100.20' in rate_limit_mod._hits
    leftover = rate_limit_mod._hits['room-create:198.51.100.20']
    assert leftover
    assert all(clock['now'] - ts < 1.0 for ts in leftover)


def test_delete_room_requires_host_key_and_removes_related_rows(client):
    room = _create_room(client)
    code, token = room['room_code'], room['host_token']
    other = _create_room(client, title='다른방')

    active = client.get(f'/api/rooms/{code}/active')
    assert active.status_code == 200
    session_id = active.get_json()['session']['id']
    joined = client.post(
        f'/api/rooms/{code}/sessions/{session_id}/join',
        json={'participant_key': f'dev:{uuid.uuid4()}', 'nickname': '삭제대상', 'track': 'starter'},
    )
    assert joined.status_code == 200

    missing = client.delete(f'/api/rooms/{code}')
    assert missing.status_code == 401

    wrong = client.delete(
        f'/api/rooms/{code}',
        headers=_host_key_headers(other['host_token']),
    )
    assert wrong.status_code == 403

    query = client.delete(
        f'/api/rooms/{code}?host_key={token}',
        headers=_host_key_headers(token),
    )
    assert query.status_code == 401
    assert query.get_json()['error'] == 'host_key_query_rejected'

    still_there = client.get(f'/api/rooms/{code}/active')
    assert still_there.status_code == 200

    deleted = client.delete(
        f'/api/rooms/{code}',
        headers=_host_key_headers(token),
    )
    assert deleted.status_code in (200, 204)

    gone = client.get(f'/api/rooms/{code}/active')
    assert gone.status_code == 404

    with app.app_context():
        assert CrewRoom.query.filter_by(room_code=code).first() is None
        leftover_sessions = RoomSession.query.filter_by(id=session_id).count()
        leftover_participants = RoomParticipant.query.filter_by(
            id=joined.get_json()['participant_id']
        ).count()
        leftover_attendance = RoomAttendance.query.filter_by(session_id=session_id).count()
        assert leftover_sessions == 0
        assert leftover_participants == 0
        assert leftover_attendance == 0


def test_delete_unknown_room_is_404(client):
    resp = client.delete(
        '/api/rooms/zzzzzzzz',
        headers=_host_key_headers('not-a-real-token'),
    )
    assert resp.status_code == 404
    assert resp.get_json()['error'] == 'room_not_found'


def test_delete_room_is_rate_limited(client):
    rooms = [_create_room(client, title=f'삭제{i}') for i in range(DELETE_RATE_PER_MIN)]
    reset_rate_limits()
    headers_ip = {'X-Forwarded-For': '203.0.113.90'}
    for room in rooms:
        resp = client.delete(
            f"/api/rooms/{room['room_code']}",
            headers={**_host_key_headers(room['host_token']), **headers_ip},
        )
        assert resp.status_code in (200, 204), resp.get_json() if resp.data else None

    extra = _create_room(client, title='삭제초과')
    blocked = client.delete(
        f"/api/rooms/{extra['room_code']}",
        headers={**_host_key_headers(extra['host_token']), **headers_ip},
    )
    assert blocked.status_code == 429
    assert blocked.get_json()['error'] == 'rate_limited'
