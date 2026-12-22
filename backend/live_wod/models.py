"""A안 방 본체 SQLAlchemy 모델. 기존 users 등 테이블은 변경하지 않는다."""

from datetime import datetime, timezone

from config.database import db


def _utcnow():
    return datetime.now(timezone.utc)


class CrewRoom(db.Model):
    __tablename__ = 'crew_rooms'

    id = db.Column(db.Integer, primary_key=True)
    room_code = db.Column(db.String(16), nullable=False, unique=True)
    host_user_id = db.Column(
        db.Integer,
        db.ForeignKey('users.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    host_token_hash = db.Column(db.String(64), nullable=False)
    title = db.Column(db.String(80), nullable=False)
    schedule_note = db.Column(db.String(80), nullable=True)
    default_wod_mode = db.Column(db.String(16), nullable=False, default='today_auto')
    default_pool_day = db.Column(db.SmallInteger, nullable=True)
    plan_tier = db.Column(db.String(16), nullable=False, default='free')
    max_members = db.Column(db.Integer, nullable=False, default=10)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)
    archived_at = db.Column(db.DateTime(timezone=True), nullable=True)

    __table_args__ = (
        db.CheckConstraint(
            "default_wod_mode IN ('today_auto','pool_day','custom')",
            name='ck_crew_rooms_wod_mode',
        ),
        db.CheckConstraint(
            "plan_tier IN ('free','host_pro','coach_pro')",
            name='ck_crew_rooms_plan',
        ),
        db.Index('idx_crew_rooms_host_user', 'host_user_id'),
    )


class RoomSession(db.Model):
    __tablename__ = 'room_sessions'

    id = db.Column(db.Integer, primary_key=True)
    room_id = db.Column(
        db.Integer,
        db.ForeignKey('crew_rooms.id', ondelete='CASCADE'),
        nullable=False,
    )
    session_date = db.Column(db.Date, nullable=False)
    wod_source = db.Column(db.String(16), nullable=False, default='today_auto')
    wod_snapshot_json = db.Column(db.JSON, nullable=False)
    status = db.Column(db.String(16), nullable=False, default='waiting')
    countdown_sec = db.Column(db.SmallInteger, nullable=False, default=10)
    started_at = db.Column(db.DateTime(timezone=True), nullable=True)
    ended_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)

    __table_args__ = (
        db.UniqueConstraint('room_id', 'session_date', name='uq_room_sessions_room_date'),
        db.CheckConstraint(
            "wod_source IN ('today_auto','pool_day','custom')",
            name='ck_room_sessions_source',
        ),
        db.CheckConstraint(
            "status IN ('waiting','countdown','running','ended')",
            name='ck_room_sessions_status',
        ),
        db.Index('idx_room_sessions_room', 'room_id', 'session_date'),
    )


class RoomParticipant(db.Model):
    __tablename__ = 'room_participants'

    id = db.Column(db.Integer, primary_key=True)
    room_id = db.Column(
        db.Integer,
        db.ForeignKey('crew_rooms.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    participant_key = db.Column(db.String(80), nullable=False)
    nickname = db.Column(db.String(20), nullable=False)
    merged_into_participant_id = db.Column(
        db.Integer,
        db.ForeignKey('room_participants.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    first_seen_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)
    last_seen_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)

    __table_args__ = (
        db.UniqueConstraint('room_id', 'participant_key', name='uq_room_participants_key'),
        db.Index('idx_room_participants_room', 'room_id'),
        db.Index('idx_room_participants_merged', 'merged_into_participant_id'),
    )


class RoomAttendance(db.Model):
    __tablename__ = 'room_attendance'

    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(
        db.Integer,
        db.ForeignKey('room_sessions.id', ondelete='CASCADE'),
        nullable=False,
    )
    room_id = db.Column(
        db.Integer,
        db.ForeignKey('crew_rooms.id', ondelete='CASCADE'),
        nullable=False,
    )
    participant_id = db.Column(
        db.Integer,
        db.ForeignKey('room_participants.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    track = db.Column(db.String(16), nullable=False)
    joined_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    result_seconds = db.Column(db.Integer, nullable=True)
    adjusted_by_host = db.Column(db.Boolean, nullable=False, default=False)

    __table_args__ = (
        db.UniqueConstraint(
            'session_id', 'participant_id', name='uq_room_attendance_session_participant'
        ),
        db.CheckConstraint(
            "track IN ('starter','bodyweight','dumbbell')",
            name='ck_room_attendance_track',
        ),
        db.Index('idx_room_attendance_room_session', 'room_id', 'session_id'),
        db.Index('idx_room_attendance_participant', 'participant_id'),
    )
