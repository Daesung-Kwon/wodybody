"""개인정보 삭제 헬퍼. CASCADE 후 잔여 0건을 확인한다."""

from __future__ import annotations

from sqlalchemy import text

from config.database import db
from live_wod.models import CrewRoom, RoomAttendance, RoomParticipant, RoomSession


def _enable_sqlite_fk() -> None:
    bind = db.session.get_bind()
    if bind is not None and bind.dialect.name == 'sqlite':
        db.session.execute(text('PRAGMA foreign_keys=ON'))


def remaining_counts_for_room(room_id: int) -> dict[str, int]:
    return {
        'crew_rooms': CrewRoom.query.filter_by(id=room_id).count(),
        'room_sessions': RoomSession.query.filter_by(room_id=room_id).count(),
        'room_participants': RoomParticipant.query.filter_by(room_id=room_id).count(),
        'room_attendance': RoomAttendance.query.filter_by(room_id=room_id).count(),
    }


def delete_participant(room_id: int, participant_id: int) -> dict[str, int]:
    """참가자와 연결 출석을 지우고 잔여 건수를 돌려준다."""
    _enable_sqlite_fk()
    participant = RoomParticipant.query.filter_by(id=participant_id, room_id=room_id).first()
    if participant is None:
        return {'room_participants': 0, 'room_attendance': 0}
    db.session.delete(participant)
    db.session.commit()
    leftover_p = RoomParticipant.query.filter_by(id=participant_id).count()
    leftover_a = RoomAttendance.query.filter_by(participant_id=participant_id).count()
    return {'room_participants': leftover_p, 'room_attendance': leftover_a}


def delete_room(room_id: int) -> dict[str, int]:
    """방과 회차·참가자·출석을 CASCADE 삭제하고 잔여 건수를 돌려준다.

    HTTP 진입점은 DELETE /api/rooms/{code} 이며, 방장 인가 뒤에 이 헬퍼를 호출한다.
    """
    _enable_sqlite_fk()
    room = CrewRoom.query.filter_by(id=room_id).first()
    if room is None:
        return remaining_counts_for_room(room_id)
    db.session.delete(room)
    db.session.commit()
    return remaining_counts_for_room(room_id)
