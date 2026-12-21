/** 기존 운동 기록으로 오늘 화면의 주간 막대·연속·최근 목록을 만든다. 서버 필드는 바꾸지 않는다. */

export interface DatedRecord {
    completed_at: string;
    program_title?: string;
    completion_time?: number;
}

export interface WeekDay {
    key: string;
    label: string;
    count: number;
    isToday: boolean;
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function localDateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function atNoon(date: Date): Date {
    const copy = new Date(date);
    copy.setHours(12, 0, 0, 0);
    return copy;
}

function recordKey(iso: string): string | null {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    return localDateKey(parsed);
}

export function weekStrip(records: DatedRecord[], now = new Date()): WeekDay[] {
    const counts = new Map<string, number>();
    for (const record of records) {
        const key = recordKey(record.completed_at);
        if (!key) continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const todayKey = localDateKey(now);
    const days: WeekDay[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
        const day = atNoon(now);
        day.setDate(day.getDate() - offset);
        const key = localDateKey(day);
        days.push({
            key,
            label: WEEKDAY[day.getDay()],
            count: counts.get(key) ?? 0,
            isToday: key === todayKey,
        });
    }
    return days;
}

/** 이번 주 일요일부터 토요일. 요일 강조는 실제 오늘 날짜를 따른다. */
export function calendarWeek(records: DatedRecord[], now = new Date()): WeekDay[] {
    const counts = new Map<string, number>();
    for (const record of records) {
        const key = recordKey(record.completed_at);
        if (!key) continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const todayKey = localDateKey(now);
    const start = atNoon(now);
    start.setDate(start.getDate() - start.getDay());
    const days: WeekDay[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
        const day = atNoon(start);
        day.setDate(start.getDate() + offset);
        const key = localDateKey(day);
        days.push({
            key,
            label: WEEKDAY[day.getDay()],
            count: counts.get(key) ?? 0,
            isToday: key === todayKey,
        });
    }
    return days;
}

/** 오늘이 비어 있으면 어제부터 센다. 오늘을 아직 안 했어도 이어진 기록은 유지된다. */
export function currentStreak(records: DatedRecord[], now = new Date()): number {
    const keys = new Set<string>();
    for (const record of records) {
        const key = recordKey(record.completed_at);
        if (key) keys.add(key);
    }
    const cursor = atNoon(now);
    if (!keys.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (keys.has(localDateKey(cursor)) && streak < 366) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
}

export function recentRecords<T extends DatedRecord>(records: T[], limit = 4): T[] {
    return [...records]
        .filter((record) => !Number.isNaN(new Date(record.completed_at).getTime()))
        .sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime())
        .slice(0, limit);
}
