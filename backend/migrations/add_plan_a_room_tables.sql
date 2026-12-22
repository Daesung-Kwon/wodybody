-- A안 방 본체 + 출석 (PostgreSQL). 기존 테이블은 변경하지 않는다.
-- IDEMPOTENT: CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS
-- 적용은 7일 테스트 Go + 대표님 운영 DB 마이그레이션 승인 후에만.
-- 파일명: 구현 요청의 add_plan_a_room_tables.sql (설계 2.5의 add_crew_room_tables.sql 과 동일 DDL).
--
-- 롤백 (역순, 기존 데이터 영향 없음):
-- DROP TABLE IF EXISTS room_attendance;
-- DROP TABLE IF EXISTS room_participants;
-- DROP TABLE IF EXISTS room_sessions;
-- DROP TABLE IF EXISTS crew_rooms;
-- 한 줄 형식: DROP TABLE IF EXISTS room_attendance, room_participants, room_sessions, crew_rooms;

CREATE TABLE IF NOT EXISTS crew_rooms (
    id                  SERIAL PRIMARY KEY,
    room_code           VARCHAR(16)  NOT NULL,
    host_user_id        INTEGER      NULL REFERENCES users(id) ON DELETE SET NULL,
    host_token_hash     CHAR(64)     NOT NULL,                 -- SHA-256 hex, 평문 비저장
    title               VARCHAR(80)  NOT NULL,
    schedule_note       VARCHAR(80)  NULL,                     -- 운영 요일·시작 시간 메모(표시용)
    default_wod_mode    VARCHAR(16)  NOT NULL DEFAULT 'today_auto',  -- today_auto | pool_day | custom
    default_pool_day    SMALLINT     NULL,                     -- pool_day일 때 1~30
    plan_tier           VARCHAR(16)  NOT NULL DEFAULT 'free',  -- free | host_pro | coach_pro (Q1은 free 고정)
    max_members         INTEGER      NOT NULL DEFAULT 10,      -- free 10, host_pro 최대 100 (기획서 5.1 가설)
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    archived_at         TIMESTAMPTZ  NULL,
    CONSTRAINT uq_crew_rooms_code UNIQUE (room_code),
    CONSTRAINT ck_crew_rooms_wod_mode CHECK (default_wod_mode IN ('today_auto','pool_day','custom')),
    CONSTRAINT ck_crew_rooms_plan CHECK (plan_tier IN ('free','host_pro','coach_pro'))
);
CREATE INDEX IF NOT EXISTS idx_crew_rooms_host_user ON crew_rooms(host_user_id);

CREATE TABLE IF NOT EXISTS room_sessions (
    id                  SERIAL PRIMARY KEY,
    room_id             INTEGER      NOT NULL REFERENCES crew_rooms(id) ON DELETE CASCADE,
    session_date        DATE         NOT NULL,                 -- KST 기준 YYYY-MM-DD
    wod_source          VARCHAR(16)  NOT NULL DEFAULT 'today_auto', -- today_auto | pool_day | custom
    wod_snapshot_json   JSONB        NOT NULL,                 -- 당일 3트랙 WOD 스냅샷 {starter, bodyweight, dumbbell}
    status              VARCHAR(16)  NOT NULL DEFAULT 'waiting',   -- waiting | countdown | running | ended
    countdown_sec       SMALLINT     NOT NULL DEFAULT 10,
    started_at          TIMESTAMPTZ  NULL,                     -- UTC. 동시 시작 기준 시각
    ended_at            TIMESTAMPTZ  NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_room_sessions_room_date UNIQUE (room_id, session_date),  -- Q1: 방·날짜당 회차 1개
    CONSTRAINT ck_room_sessions_source CHECK (wod_source IN ('today_auto','pool_day','custom')),
    CONSTRAINT ck_room_sessions_status CHECK (status IN ('waiting','countdown','running','ended'))
);
CREATE INDEX IF NOT EXISTS idx_room_sessions_room ON room_sessions(room_id, session_date DESC);

CREATE TABLE IF NOT EXISTS room_participants (
    id                          SERIAL PRIMARY KEY,
    room_id                     INTEGER      NOT NULL REFERENCES crew_rooms(id) ON DELETE CASCADE,
    participant_key             VARCHAR(80)  NOT NULL,         -- 'dev:<uuidv4>' 또는 'user:<id>'
    nickname                    VARCHAR(20)  NOT NULL,
    merged_into_participant_id  INTEGER      NULL REFERENCES room_participants(id) ON DELETE SET NULL,
    first_seen_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_seen_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_room_participants_key UNIQUE (room_id, participant_key)
);
CREATE INDEX IF NOT EXISTS idx_room_participants_room ON room_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_room_participants_merged ON room_participants(merged_into_participant_id);

CREATE TABLE IF NOT EXISTS room_attendance (
    id                  SERIAL PRIMARY KEY,
    session_id          INTEGER      NOT NULL REFERENCES room_sessions(id) ON DELETE CASCADE,
    room_id             INTEGER      NOT NULL REFERENCES crew_rooms(id) ON DELETE CASCADE,
    participant_id      INTEGER      NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
    track               VARCHAR(16)  NOT NULL,                 -- starter | bodyweight | dumbbell
    joined_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),   -- joined 이벤트
    completed_at        TIMESTAMPTZ  NULL,                     -- completed 이벤트 (NULL이면 참여만)
    result_seconds      INTEGER      NULL,
    adjusted_by_host    BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_room_attendance_session_participant UNIQUE (session_id, participant_id),
    CONSTRAINT ck_room_attendance_track CHECK (track IN ('starter','bodyweight','dumbbell'))
);
CREATE INDEX IF NOT EXISTS idx_room_attendance_room_session ON room_attendance(room_id, session_id);
CREATE INDEX IF NOT EXISTS idx_room_attendance_participant ON room_attendance(participant_id);
