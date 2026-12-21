/**
 * WB-1 측정 이벤트. 이메일·IP·사용자 ID를 넣지 않는다.
 * 백엔드 전송은 VITE_FAKEDOOR_EVENTS_ENABLED 가 정확히 true 일 때만 시도한다.
 * 기본값은 꺼짐이며, 꺼져 있으면 네트워크 호출이 없다.
 */

export type WbEventName =
    | 'landing_view'
    | 'start_today_wod'
    | 'fakedoor_click'
    | 'workout_complete'
    | 'crew_room_open'
    | 'track_switch'
    | 'movement_row_tap'
    | 'movement_swap'
    | 'lang_switch';

export type FakeDoorPlan = 'standard' | 'ai_pt';

export interface WbEventPayload {
    plan?: FakeDoorPlan;
}

const ALLOWED: ReadonlySet<string> = new Set([
    'landing_view',
    'start_today_wod',
    'fakedoor_click',
    'workout_complete',
    'crew_room_open',
    'track_switch',
    'movement_row_tap',
    'movement_swap',
    'lang_switch',
]);

const PII_KEYS = ['email', 'ip', 'user_id', 'userId', 'name', 'phone'];

const memory: Array<{ event: WbEventName; payload: WbEventPayload }> = [];

export function fakedoorEventsEnabled(): boolean {
    return import.meta.env.VITE_FAKEDOOR_EVENTS_ENABLED === 'true';
}

export function recordedEvents(): ReadonlyArray<{ event: WbEventName; payload: WbEventPayload }> {
    return memory;
}

export function resetRecordedEvents(): void {
    memory.length = 0;
}

function sanitize(payload: WbEventPayload | undefined): WbEventPayload {
    if (!payload) return {};
    const clean: WbEventPayload = {};
    if (payload.plan === 'standard' || payload.plan === 'ai_pt') {
        clean.plan = payload.plan;
    }
    return clean;
}

export function track(event: WbEventName, payload?: WbEventPayload): void {
    if (!ALLOWED.has(event)) return;
    const clean = sanitize(payload);
    memory.push({ event, payload: clean });

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wb-analytics', { detail: { event, payload: clean } }));
    }

    if (!fakedoorEventsEnabled()) return;
    const endpoint = String(import.meta.env.VITE_FAKEDOOR_EVENTS_URL || '').trim();
    if (!endpoint) return;

    const body: Record<string, string> = { event };
    if (clean.plan) body.plan = clean.plan;
    for (const key of PII_KEYS) {
        if (key in body) delete body[key];
    }

    void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
    }).catch(() => undefined);
}
