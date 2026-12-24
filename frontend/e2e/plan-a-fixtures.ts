import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page, Route } from '@playwright/test';

const wodsFile = JSON.parse(
    readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/daily-wods-30d.json'), 'utf8'),
) as { wods: Array<{ dayIndex: number; track: string }> };

export const ROOM_CODE = 'k7m2pq9x';
export const HOST_TOKEN = 'host-secret';
export const LONG_TITLE = '아침 6시 홈트레이닝 챌린지 함께하는 우리동네 운동방';
export const LONG_NICK = '아주아주아주아주긴닉네임입니다';

const wods = wodsFile.wods;

function wodFor(track: string) {
    return wods.find((wod) => wod.dayIndex === 1 && wod.track === track);
}

export function wodSnapshot() {
    return {
        starter: wodFor('starter'),
        bodyweight: wodFor('bodyweight'),
        dumbbell: wodFor('dumbbell'),
        dayIndex: 1,
    };
}

export function participants(count = 18) {
    return Array.from({ length: count }, (_, index) => ({
        participant_id: 40 + index,
        nickname: index === 0 ? LONG_NICK : index === count - 1 ? '하늘' : `멤버${index + 1}`,
        track: index % 3 === 0 ? 'starter' : index % 3 === 1 ? 'bodyweight' : 'dumbbell',
        completed: index < 12,
    }));
}

export function activeRoom(partial: Record<string, unknown> = {}) {
    const now = Date.now();
    return {
        room: { title: LONG_TITLE, schedule_note: '매일 오전 6:00' },
        session: {
            id: 12,
            session_date: '2026-12-22',
            status: 'running',
            countdown_sec: 0,
            started_at_ms: now - 75_000,
            ended_at_ms: null,
            wod: wodSnapshot(),
        },
        counts: { joined: 1284, completed: 1097 },
        participants: participants(18),
        version: '12:running:1284:1097:18',
        server_now_ms: now,
        ...partial,
    };
}

export function attendance(empty = false) {
    const rows = empty
        ? []
        : participants(18).map((person, index) => ({
              participant_id: 40 + index,
              nickname: person.nickname,
              track: person.track,
              state: person.completed ? 'completed' : 'joined',
              result_seconds: person.completed ? 600 + index : null,
              adjusted_by_host: false,
          }));
    return {
        today: {
            session_date: '2026-12-22',
            joined: empty ? 0 : 18,
            completed: empty ? 0 : 12,
            rows,
        },
        week: {
            dates: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
            completion_rate: empty ? 0 : 0.72,
            rows: empty
                ? []
                : rows.map((row) => ({
                      participant_id: row.participant_id,
                      nickname: row.nickname,
                      marks: ['completed', 'none', 'joined', 'none', 'completed', 'none', row.state],
                  })),
        },
        absent_recent: empty ? [] : [{ participant_id: 99, nickname: '바다', last_joined_date: '2026-12-18' }],
        summary_text: empty
            ? `${LONG_TITLE}\n참여 0명\n완주 0명`
            : `${LONG_TITLE}\n참여 18명\n완주 12명\n이번 주 완주율 72%`,
        csv: {
            header: ['닉네임', '12/22'],
            rows: empty ? [] : rows.map((row) => [row.nickname, row.state === 'completed' ? '완주' : '참여']),
        },
        limits: {
            plan_tier: 'free',
            max_members: 10,
            member_count: empty ? 0 : 18,
            over_free_limit: !empty,
            history_days: 7,
            history_limited: true,
        },
        server_now_ms: Date.now(),
    };
}

function json(route: Route, body: unknown, status = 200) {
    return route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
    });
}

export async function mockPlanAApi(
    page: Page,
    options: {
        room?: 'ok' | 'loading' | 'error' | 'done' | 'waiting';
        host?: 'ok' | 'empty' | 'loading' | 'error';
    } = {},
) {
    const roomMode = options.room ?? 'ok';
    const hostMode = options.host ?? 'ok';

    await page.route('**/api/**', async (route) => {
        const url = route.request().url();
        const method = route.request().method();

        if (url.includes('/attendance')) {
            if (hostMode === 'loading') return;
            if (hostMode === 'error') {
                return json(route, { error: 'network_error', message: '네트워크에 연결할 수 없습니다' }, 503);
            }
            return json(route, attendance(hostMode === 'empty'));
        }

        if (url.includes('/active')) {
            if (roomMode === 'loading' || hostMode === 'loading') return;
            if (roomMode === 'error') {
                return json(route, { error: 'network_error', message: '네트워크에 연결할 수 없습니다' }, 503);
            }
            if (roomMode === 'waiting') {
                return json(
                    route,
                    activeRoom({
                        session: {
                            id: 12,
                            session_date: '2026-12-22',
                            status: 'waiting',
                            countdown_sec: 10,
                            started_at_ms: null,
                            ended_at_ms: null,
                            wod: wodSnapshot(),
                        },
                        counts: { joined: 18, completed: 0 },
                        participants: participants(18).map((person) => ({ ...person, completed: false })),
                        version: '12:waiting:18:0:18',
                    }),
                );
            }
            if (roomMode === 'done') {
                return json(
                    route,
                    activeRoom({
                        counts: { joined: 1284, completed: 1098 },
                        participants: participants(18).map((person, index) => ({
                            ...person,
                            completed: index < 12 || person.nickname === '하늘',
                        })),
                        version: '12:running:1284:1098:18',
                    }),
                );
            }
            return json(route, activeRoom());
        }

        if (url.includes('/join') && method === 'POST') {
            return json(route, {
                participant_id: 57,
                nickname: '하늘',
                track: 'bodyweight',
                joined_at_ms: Date.now(),
                completed_at_ms: roomMode === 'done' ? Date.now() : null,
                server_now_ms: Date.now(),
            });
        }

        if (url.includes('/complete') && method === 'POST') {
            return json(route, {
                completed_at_ms: Date.now(),
                result_seconds: 75,
                already_completed: false,
                server_now_ms: Date.now(),
            });
        }

        if (url.endsWith('/api/rooms') && method === 'POST') {
            return json(
                route,
                {
                    room_code: ROOM_CODE,
                    invite_url: `https://www.wodybody.com/r/${ROOM_CODE}`,
                    host_url: `https://www.wodybody.com/host/rooms/${ROOM_CODE}#host_key=tok-1`,
                    host_token: 'tok-1',
                    plan_tier: 'free',
                    max_members: 10,
                    server_now_ms: Date.now(),
                },
                201,
            );
        }

        return json(route, { error: 'not_mocked', message: url }, 404);
    });
}

export async function seedMemberSession(page: Page, done = false) {
    await page.addInitScript(
        ({ code, done: isDone }) => {
            localStorage.setItem('wb-lang', 'ko');
            localStorage.setItem('wb_live_nickname', '하늘');
            localStorage.setItem('wb_live_track', 'bodyweight');
            localStorage.setItem(`wb_live_enter:${code}`, '1');
            localStorage.setItem(`wb_live_joined:${code}`, '12');
            if (isDone) localStorage.setItem(`wb_live_done:${code}`, '1');
        },
        { code: ROOM_CODE, done },
    );
}

export async function seedHostKey(page: Page) {
    await page.addInitScript(
        ({ code, token }) => {
            localStorage.setItem('wb-lang', 'ko');
            localStorage.setItem(`wb_host_key:${code}`, token);
        },
        { code: ROOM_CODE, token: HOST_TOKEN },
    );
}
