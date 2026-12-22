/**
 * A안 라이브 WOD 공유 REST 클라이언트.
 * 백엔드 Draft PR #54 의 7개 엔드포인트와 1:1로 맞춘다.
 * 멤버 화면은 이 모듈만 호출하고, 기존 apiRequest 의 로그인 리다이렉트는 쓰지 않는다.
 */
import { apiBaseUrl } from './env';
import { getAccessToken } from './tokenStore';
import { isTrackId, type PoolWod, type TrackId } from './catalogTypes';

export const PARTICIPANT_KEY_STORAGE = 'wb_participant_key';
export const LIVE_NICKNAME_STORAGE = 'wb_live_nickname';
export const LIVE_TRACK_STORAGE = 'wb_live_track';

const DEV_KEY_RE =
    /^dev:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export type SessionStatus = 'waiting' | 'countdown' | 'running' | 'ended';
export type WodMode = 'today_auto' | 'pool_day' | 'custom';
export type SessionAction = 'create' | 'start' | 'end';
export type AttendanceMark = 'completed' | 'joined' | 'none';
export type PlanTier = 'free' | 'host_pro' | 'coach_pro';

export interface LiveWodErrorBody {
    error: string;
    message: string;
    server_now_ms?: number;
}

export class LiveWodApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly serverNowMs: number | null;

    constructor(status: number, code: string, message: string, serverNowMs: number | null = null) {
        super(message);
        this.name = 'LiveWodApiError';
        this.status = status;
        this.code = code;
        this.serverNowMs = serverNowMs;
    }
}

export interface CreateRoomRequest {
    title: string;
    schedule_note?: string | null;
    default_wod_mode?: WodMode;
    default_pool_day?: number | null;
}

export interface CreateRoomResponse {
    room_code: string;
    invite_url: string;
    host_url: string;
    host_token: string;
    plan_tier: PlanTier;
    max_members: number;
    server_now_ms: number;
}

export interface LiveRoomMeta {
    title: string;
    schedule_note: string | null;
}

export interface LiveWodSnapshot {
    starter?: PoolWod;
    bodyweight?: PoolWod;
    dumbbell?: PoolWod;
    dayIndex?: number;
}

export interface LiveSessionSnapshot {
    id: number;
    session_date: string;
    status: SessionStatus;
    countdown_sec: number;
    started_at_ms: number | null;
    ended_at_ms: number | null;
    wod: LiveWodSnapshot;
}

export interface LiveParticipantChip {
    nickname: string;
    track: TrackId;
    completed: boolean;
}

export interface ActiveRoomSnapshot {
    unchanged?: false;
    room: LiveRoomMeta;
    session: LiveSessionSnapshot | null;
    counts: { joined: number; completed: number };
    participants: LiveParticipantChip[];
    version: string;
    server_now_ms: number;
}

export interface ActiveRoomUnchanged {
    unchanged: true;
    version: string;
    server_now_ms: number;
}

export type ActiveRoomResult = ActiveRoomSnapshot | ActiveRoomUnchanged;

export interface ManageSessionRequest {
    action: SessionAction;
    wod_source?: WodMode;
    pool_day?: number | null;
    countdown_sec?: number;
    allow_restart?: boolean;
}

export interface ManageSessionResponse {
    session: {
        id: number;
        status: SessionStatus;
        started_at_ms: number | null;
        countdown_sec: number;
        session_date?: string;
        ended_at_ms?: number | null;
    };
    server_now_ms: number;
}

export interface JoinSessionRequest {
    participant_key: string;
    nickname: string;
    track: TrackId;
}

export interface JoinSessionResponse {
    participant_id: number;
    nickname: string;
    track: TrackId;
    joined_at_ms: number | null;
    completed_at_ms: number | null;
    server_now_ms: number;
}

export interface CompleteSessionRequest {
    participant_key: string;
    nickname?: string;
    track?: TrackId;
}

export interface CompleteSessionResponse {
    completed_at_ms: number | null;
    result_seconds: number | null;
    already_completed: boolean;
    server_now_ms: number;
}

export interface HostAuth {
    hostToken?: string | null;
    loginToken?: string | null;
}

export interface HostAttendanceQuery {
    date?: string;
    days?: number;
}

export interface HostAttendanceRow {
    participant_id: number;
    nickname: string;
    track: TrackId;
    state: 'joined' | 'completed';
    status?: 'completed' | 'joined' | 'absent';
    result_seconds: number | null;
    adjusted_by_host: boolean;
}

export interface HostWeekRow {
    participant_id: number;
    nickname: string;
    marks: AttendanceMark[];
    track?: TrackId | null;
    status?: 'completed' | 'joined' | 'absent';
}

export interface HostAttendanceResponse {
    today: {
        session_date: string;
        joined: number;
        completed: number;
        rows: HostAttendanceRow[];
    };
    week: {
        dates: string[];
        completion_rate: number;
        rows: HostWeekRow[];
    };
    absent_recent: Array<{
        participant_id: number;
        nickname: string;
        last_joined_date: string | null;
    }>;
    summary_text: string;
    csv: { header: string[]; rows: string[][]; text?: string };
    limits: {
        plan_tier: PlanTier;
        max_members: number;
        member_count: number;
        over_free_limit: boolean;
        history_days: number;
        history_limited: boolean;
    };
    server_now_ms: number;
}

export interface MergeParticipantsRequest {
    source_participant_id: number;
    target_participant_id: number;
}

export interface AdjustAttendanceRequest {
    attendance: {
        session_id: number;
        participant_id: number;
        state: AttendanceMark;
    };
}

export type MergeOrAdjustRequest = MergeParticipantsRequest | AdjustAttendanceRequest;

export interface MergeOrAdjustResponse {
    today: HostAttendanceResponse['today'];
    server_now_ms: number;
}

let rememberedClockOffsetMs = 0;

/** clockOffsetMs = server_now_ms - Date.now() */
export function clockOffsetMs(serverNowMs: number, clientNowMs: number = Date.now()): number {
    return serverNowMs - clientNowMs;
}

export function rememberClockOffset(serverNowMs: number, clientNowMs: number = Date.now()): number {
    rememberedClockOffsetMs = clockOffsetMs(serverNowMs, clientNowMs);
    return rememberedClockOffsetMs;
}

export function getRememberedClockOffsetMs(): number {
    return rememberedClockOffsetMs;
}

export function resetRememberedClockOffset(): void {
    rememberedClockOffsetMs = 0;
}

export function serverNowMs(offsetMs: number = rememberedClockOffsetMs, clientNowMs: number = Date.now()): number {
    return clientNowMs + offsetMs;
}

export function isUnchangedActiveRoom(result: ActiveRoomResult): result is ActiveRoomUnchanged {
    return result.unchanged === true;
}

function randomUuid(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function readStoredParticipantKey(): string | null {
    try {
        const raw = localStorage.getItem(PARTICIPANT_KEY_STORAGE);
        if (raw && DEV_KEY_RE.test(raw)) return raw;
    } catch {
        /* ignore */
    }
    return null;
}

export function getOrCreateDeviceParticipantKey(): string {
    const existing = readStoredParticipantKey();
    if (existing) return existing;
    const next = `dev:${randomUuid()}`;
    try {
        localStorage.setItem(PARTICIPANT_KEY_STORAGE, next);
    } catch {
        /* ignore quota */
    }
    return next;
}

/** 로그인 사용자는 user:<id>, 그 외는 localStorage 의 dev:<uuid>. */
export function participantKey(userId?: number | null): string {
    if (typeof userId === 'number' && Number.isFinite(userId) && userId > 0) {
        return `user:${Math.trunc(userId)}`;
    }
    return getOrCreateDeviceParticipantKey();
}

export function readStoredNickname(): string {
    try {
        return (localStorage.getItem(LIVE_NICKNAME_STORAGE) ?? '').trim();
    } catch {
        return '';
    }
}

export function persistNickname(nickname: string): void {
    try {
        localStorage.setItem(LIVE_NICKNAME_STORAGE, nickname.trim());
    } catch {
        /* ignore */
    }
}

export function readStoredLiveTrack(): TrackId {
    try {
        const raw = localStorage.getItem(LIVE_TRACK_STORAGE);
        if (isTrackId(raw)) return raw;
    } catch {
        /* ignore */
    }
    return 'bodyweight';
}

export function persistLiveTrack(track: TrackId): void {
    try {
        localStorage.setItem(LIVE_TRACK_STORAGE, track);
    } catch {
        /* ignore */
    }
}

export function joinedSessionStorageKey(code: string): string {
    return `wb_live_joined:${code.trim().toLowerCase()}`;
}

export function readJoinedSessionId(code: string): number | null {
    try {
        const raw = localStorage.getItem(joinedSessionStorageKey(code));
        if (!raw) return null;
        const value = Number(raw);
        return Number.isInteger(value) && value > 0 ? value : null;
    } catch {
        return null;
    }
}

export function persistJoinedSessionId(code: string, sessionId: number): void {
    try {
        localStorage.setItem(joinedSessionStorageKey(code), String(sessionId));
    } catch {
        /* ignore */
    }
}

export function readPendingEnter(code: string): boolean {
    try {
        return localStorage.getItem(`wb_live_enter:${code.trim().toLowerCase()}`) === '1';
    } catch {
        return false;
    }
}

export function persistPendingEnter(code: string, pending: boolean): void {
    try {
        const key = `wb_live_enter:${code.trim().toLowerCase()}`;
        if (pending) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
    } catch {
        /* ignore */
    }
}

interface RequestOptions {
    method?: string;
    body?: unknown;
    loginToken?: string | null;
    hostToken?: string | null;
    query?: Record<string, string | number | undefined>;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
    const base = apiBaseUrl().replace(/\/$/, '');
    const url = new URL(`${base}${path}`);
    if (query) {
        for (const [key, value] of Object.entries(query)) {
            if (value === undefined || value === '') continue;
            url.searchParams.set(key, String(value));
        }
    }
    return url.toString();
}

async function resolveLoginToken(explicit?: string | null): Promise<string | null> {
    if (explicit !== undefined) return explicit;
    try {
        return await getAccessToken();
    } catch {
        return null;
    }
}

async function liveRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const bearer = options.hostToken || (await resolveLoginToken(options.loginToken));
    if (bearer) headers.Authorization = `Bearer ${bearer}`;

    let response: Response;
    try {
        response = await fetch(buildUrl(path, options.query), {
            method: options.method ?? 'GET',
            headers,
            credentials: 'omit',
            body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        });
    } catch {
        throw new LiveWodApiError(0, 'network_error', '네트워크에 연결할 수 없습니다');
    }

    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const serverNow = typeof payload.server_now_ms === 'number' ? payload.server_now_ms : null;
    if (serverNow != null) rememberClockOffset(serverNow);

    if (!response.ok) {
        const code = typeof payload.error === 'string' ? payload.error : 'request_failed';
        const message =
            typeof payload.message === 'string' && payload.message
                ? payload.message
                : '요청을 처리하지 못했습니다';
        throw new LiveWodApiError(response.status, code, message, serverNow);
    }

    return payload as T;
}

export async function createRoom(
    body: CreateRoomRequest,
    loginToken?: string | null,
): Promise<CreateRoomResponse> {
    return liveRequest<CreateRoomResponse>('/api/rooms', {
        method: 'POST',
        body,
        loginToken,
    });
}

export async function getActiveRoom(code: string, since?: string | null): Promise<ActiveRoomResult> {
    const result = await liveRequest<ActiveRoomResult>(`/api/rooms/${encodeURIComponent(code)}/active`, {
        query: since ? { since } : undefined,
    });
    return result;
}

export async function manageSession(
    code: string,
    body: ManageSessionRequest,
    auth: HostAuth = {},
): Promise<ManageSessionResponse> {
    return liveRequest<ManageSessionResponse>(`/api/rooms/${encodeURIComponent(code)}/sessions`, {
        method: 'POST',
        body,
        hostToken: auth.hostToken,
        loginToken: auth.loginToken,
    });
}

export async function joinSession(
    code: string,
    sessionId: number,
    body: JoinSessionRequest,
    loginToken?: string | null,
): Promise<JoinSessionResponse> {
    return liveRequest<JoinSessionResponse>(
        `/api/rooms/${encodeURIComponent(code)}/sessions/${sessionId}/join`,
        {
            method: 'POST',
            body,
            loginToken,
        },
    );
}

export async function completeSession(
    code: string,
    sessionId: number,
    body: CompleteSessionRequest,
    loginToken?: string | null,
): Promise<CompleteSessionResponse> {
    return liveRequest<CompleteSessionResponse>(
        `/api/rooms/${encodeURIComponent(code)}/sessions/${sessionId}/complete`,
        {
            method: 'POST',
            body,
            loginToken,
        },
    );
}

export async function getHostAttendance(
    code: string,
    auth: HostAuth = {},
    query: HostAttendanceQuery = {},
): Promise<HostAttendanceResponse> {
    return liveRequest<HostAttendanceResponse>(`/api/host/rooms/${encodeURIComponent(code)}/attendance`, {
        hostToken: auth.hostToken,
        loginToken: auth.loginToken,
        query: {
            date: query.date,
            days: query.days,
        },
    });
}

export async function mergeOrAdjustParticipant(
    code: string,
    body: MergeOrAdjustRequest,
    auth: HostAuth = {},
): Promise<MergeOrAdjustResponse> {
    return liveRequest<MergeOrAdjustResponse>(
        `/api/host/rooms/${encodeURIComponent(code)}/participants/merge`,
        {
            method: 'PATCH',
            body,
            hostToken: auth.hostToken,
            loginToken: auth.loginToken,
        },
    );
}
