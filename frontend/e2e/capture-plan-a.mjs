import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const OUT = '/opt/cursor/artifacts';
const BASE = 'http://127.0.0.1:3000';
const CODE = 'k7m2pq9x';
const TOKEN = 'host-secret';
const VIEWPORTS = [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x553', width: 375, height: 553 },
    { name: '744x1024', width: 744, height: 1024 },
    { name: '1280x800', width: 1280, height: 800 },
];

mkdirSync(OUT, { recursive: true });

async function waitForServer() {
    for (let i = 0; i < 40; i += 1) {
        try {
            const res = await fetch(BASE);
            if (res.ok) return;
        } catch {
            /* retry */
        }
        await delay(250);
    }
    throw new Error('dev server did not start');
}

const wods = JSON.parse(
    readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/daily-wods-30d.json'), 'utf8'),
).wods;

function wodSnapshot() {
    return {
        starter: wods.find((wod) => wod.dayIndex === 1 && wod.track === 'starter'),
        bodyweight: wods.find((wod) => wod.dayIndex === 1 && wod.track === 'bodyweight'),
        dumbbell: wods.find((wod) => wod.dayIndex === 1 && wod.track === 'dumbbell'),
        dayIndex: 1,
    };
}

function participants() {
    return Array.from({ length: 18 }, (_, index) => ({
        nickname: index === 0 ? '아주아주아주아주긴닉네임입니다' : `멤버${index + 1}`,
        track: 'bodyweight',
        completed: index < 12,
    }));
}

function activeRoom() {
    const now = Date.now();
    return {
        room: { title: '아침 6시 홈트레이닝 챌린지 함께하는 우리동네 운동방', schedule_note: '매일 오전 6:00' },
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
        participants: participants(),
        version: '12:running:1284:1097:18',
        server_now_ms: now,
    };
}

function attendance(empty = false) {
    const rows = empty
        ? []
        : participants().map((person, index) => ({
              participant_id: 40 + index,
              nickname: person.nickname,
              track: person.track,
              state: person.completed ? 'completed' : 'joined',
              result_seconds: person.completed ? 600 + index : null,
              adjusted_by_host: false,
          }));
    return {
        today: { session_date: '2026-12-22', joined: empty ? 0 : 18, completed: empty ? 0 : 12, rows },
        week: {
            dates: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
            completion_rate: empty ? 0 : 0.72,
            rows: empty ? [] : rows.map((row) => ({ participant_id: row.participant_id, nickname: row.nickname, marks: ['completed', 'none', 'joined', 'none', 'completed', 'none', row.state] })),
        },
        absent_recent: empty ? [] : [{ participant_id: 99, nickname: '바다', last_joined_date: '2026-12-18' }],
        summary_text: '요약',
        csv: { header: ['닉네임'], rows: [] },
        limits: { plan_tier: 'free', max_members: 10, member_count: empty ? 0 : 18, over_free_limit: !empty, history_days: 7, history_limited: true },
        server_now_ms: Date.now(),
    };
}

async function mock(page, mode) {
    await page.route('**/api/**', async (route) => {
        const url = route.request().url();
        const method = route.request().method();
        if (mode === 'loading') return;
        if (mode === 'error') {
            return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'network_error', message: '네트워크에 연결할 수 없습니다' }) });
        }
        if (url.includes('/attendance')) {
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(attendance(mode === 'empty')) });
        }
        if (url.includes('/active')) {
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(activeRoom()) });
        }
        if (url.includes('/join') && method === 'POST') {
            return route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    participant_id: 41,
                    nickname: '하늘',
                    track: 'bodyweight',
                    joined_at_ms: Date.now(),
                    completed_at_ms: mode === 'done' ? Date.now() : null,
                    server_now_ms: Date.now(),
                }),
            });
        }
        return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not_mocked', message: url }) });
    });
}

async function shot(page, name) {
    await delay(400);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '3000', '--strictPort'], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
});

try {
    await waitForServer();
    const browser = await chromium.launch();

    for (const vp of VIEWPORTS) {
        const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
        await mock(page, 'ok');
        await page.goto(`${BASE}/host/new`);
        await page.locator('[data-host-create]').waitFor();
        await shot(page, `host-new-${vp.name}`);
        await page.close();
    }

    for (const vp of VIEWPORTS) {
        const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
        await page.addInitScript((code) => {
            localStorage.setItem('wb-lang', 'ko');
            localStorage.setItem('wb_live_nickname', '하늘');
            localStorage.setItem('wb_live_track', 'bodyweight');
            localStorage.setItem(`wb_live_enter:${code}`, '1');
            localStorage.setItem(`wb_live_joined:${code}`, '12');
        }, CODE);
        await mock(page, 'ok');
        await page.goto(`${BASE}/r/${CODE}`);
        await page.getByRole('button', { name: '완주 기록하기' }).waitFor();
        await shot(page, `room-${vp.name}-filled`);
        await page.close();
    }

    for (const vp of VIEWPORTS) {
        const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
        await page.addInitScript(({ code, token }) => {
            localStorage.setItem('wb-lang', 'ko');
            localStorage.setItem(`wb_host_key:${code}`, token);
        }, { code: CODE, token: TOKEN });
        await mock(page, 'ok');
        await page.goto(`${BASE}/host/rooms/${CODE}`);
        await page.locator('[data-host-attendance]').waitFor();
        await page.getByRole('heading', { name: /아침 6시/ }).waitFor();
        await shot(page, `host-room-${vp.name}-filled`);
        await page.close();
    }

    const extras = [
        { name: 'room-390-loading', path: `/r/${CODE}`, mode: 'loading', member: true },
        { name: 'room-390-error', path: `/r/${CODE}`, mode: 'error', member: true },
        { name: 'room-390-done', path: `/r/${CODE}`, mode: 'done', member: true },
        { name: 'host-room-390-empty', path: `/host/rooms/${CODE}`, mode: 'empty', host: true },
        { name: 'host-room-390-loading', path: `/host/rooms/${CODE}`, mode: 'loading', host: true },
        { name: 'host-room-390-error', path: `/host/rooms/${CODE}`, mode: 'error', host: true },
        { name: 'host-new-390-form', path: '/host/new', mode: 'ok' },
    ];

    for (const extra of extras) {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
        if (extra.member) {
            await page.addInitScript((code) => {
                localStorage.setItem('wb-lang', 'ko');
                localStorage.setItem('wb_live_nickname', '하늘');
                localStorage.setItem(`wb_live_enter:${code}`, '1');
                localStorage.setItem(`wb_live_joined:${code}`, '12');
            }, CODE);
        }
        if (extra.host) {
            await page.addInitScript(({ code, token }) => {
                localStorage.setItem('wb-lang', 'ko');
                localStorage.setItem(`wb_host_key:${code}`, token);
            }, { code: CODE, token: TOKEN });
        }
        await mock(page, extra.mode);
        await page.goto(`${BASE}${extra.path}`);
        await delay(extra.mode === 'loading' ? 3400 : 600);
        await shot(page, extra.name);
        await page.close();
    }

    // Measure 오늘의 운동 Y on live vs done at 390x844
    const livePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await livePage.addInitScript((code) => {
        localStorage.setItem('wb-lang', 'ko');
        localStorage.setItem('wb_live_nickname', '하늘');
        localStorage.setItem(`wb_live_enter:${code}`, '1');
        localStorage.setItem(`wb_live_joined:${code}`, '12');
    }, CODE);
    await mock(livePage, 'ok');
    await livePage.goto(`${BASE}/r/${CODE}`);
    await livePage.getByRole('button', { name: '완주 기록하기' }).waitFor();
    const liveY = await livePage.getByText('오늘의 운동', { exact: true }).evaluate((el) => el.getBoundingClientRect().top);
    await livePage.close();

    const donePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await donePage.addInitScript((code) => {
        localStorage.setItem('wb-lang', 'ko');
        localStorage.setItem('wb_live_nickname', '하늘');
        localStorage.setItem(`wb_live_enter:${code}`, '1');
        localStorage.setItem(`wb_live_joined:${code}`, '12');
    }, CODE);
    await mock(donePage, 'done');
    await donePage.goto(`${BASE}/r/${CODE}`);
    await donePage.getByText('완주', { exact: true }).waitFor();
    const doneY = await donePage.getByText('오늘의 운동', { exact: true }).evaluate((el) => el.getBoundingClientRect().top);
    await donePage.close();

    console.log(JSON.stringify({ liveY, doneY, delta: doneY - liveY }, null, 2));
    await browser.close();
} finally {
    server.kill('SIGTERM');
}
