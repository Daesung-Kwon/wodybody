import type { Page, Route } from '@playwright/test';

const USER = { id: 1, email: 'qa@example.com', name: 'QA' };

const STATS = {
    total_workouts: 2,
    average_time: 90,
    best_time: 60,
    programs_completed: 1,
    recent_improvement: 0,
    program_stats: {},
};

const RECORDS = {
    records: [
        {
            id: 11,
            user_id: 1,
            program_id: 17,
            program_title: '엔진 20',
            completion_time: 80,
            notes: '',
            is_public: false,
            completed_at: '2026-12-20T09:00:00',
        },
        {
            id: 12,
            user_id: 1,
            program_id: 18,
            program_title: '모빌리티',
            completion_time: 60,
            notes: '',
            is_public: false,
            completed_at: '2026-12-22T09:00:00',
        },
    ],
    total_count: 2,
};

const PREFS = {
    goals: ['general_fitness'],
    equipment: ['bodyweight'],
    available_minutes: 20,
    difficulty: 'intermediate',
    push_time: '09:00',
    timezone: 'Asia/Seoul',
    push_enabled: true,
};

const PROGRAMS = {
    programs: [
        {
            id: 1,
            title: '내 엔진',
            description: '내가 만든 운동',
            creator_name: 'QA',
            workout_type: 'wod',
            target_value: '',
            difficulty: 'intermediate',
            is_open: false,
            participants: 0,
            max_participants: 1,
            created_at: '2026-12-11',
            is_registered: true,
            exercises: [],
        },
        {
            id: 2,
            title: '공개 프란',
            description: '벤치마크',
            creator_name: '코치',
            workout_type: 'wod',
            target_value: '',
            difficulty: 'advanced',
            participants: 3,
            max_participants: 20,
            created_at: '2026-12-01',
            is_registered: false,
            exercises: [],
        },
    ],
};

function json(route: Route, body: unknown, status = 200) {
    return route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
    });
}

export async function seedMemberSession(page: Page) {
    await page.addInitScript(() => {
        window.localStorage.setItem('access_token', 'e2e-token');
        window.localStorage.setItem('wb-lang', 'ko');
        window.localStorage.setItem('wb-track', 'bodyweight');
        window.localStorage.setItem(
            'wodybody:xai-transfer-consent',
            JSON.stringify({
                consentedAt: '2026-12-01T00:00:00.000Z',
                policyVersion: '2026-10-28',
                purpose: 'xai_transfer',
            }),
        );
    });
}

export async function mockAppShellApi(page: Page) {
    await page.route('**/socket.io/**', (route) => route.abort());
    await page.route('**/api/**', async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname;
        if (path === '/api/user/profile') return json(route, USER);
        if (path === '/api/notifications') return json(route, []);
        if (path === '/api/today') {
            return json(route, {
                id: 1,
                user_id: 1,
                assignment_date: '2026-12-24',
                program_id: 17,
                source: 'fallback',
                ai_rationale: '',
                intensity_hint: 'moderate',
                duration_estimate_minutes: 20,
                refresh_count: 0,
                completed_at: null,
                skipped_at: null,
                feedback: {},
                program: {
                    id: 17,
                    title: 'not-today',
                    difficulty: 'intermediate',
                    created_at: '2026-01-01T09:00:00',
                },
            });
        }
        if (path === '/api/users/records/stats') return json(route, STATS);
        if (path === '/api/users/records') return json(route, RECORDS);
        if (path === '/api/me/preferences') return json(route, PREFS);
        if (path === '/api/user/programs') return json(route, { programs: [PROGRAMS.programs[0]] });
        if (path === '/api/programs') return json(route, PROGRAMS);
        if (path.startsWith('/api/programs/') && path.endsWith('/exercises')) {
            return json(route, { exercises: [] });
        }
        return json(route, { message: `unmocked ${path}` }, 404);
    });
}
