/** 오늘 화면에 올릴 WOD인지. 백엔드 `utils/wod_dates.py`와 같은 규칙이다. */

export interface WodDateSource {
    title?: string | null;
    created_at?: string | null;
}

const ISO_PREFIX = /^\s*(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:\s*\([^)]{1,8}\))?/;
const MD_PREFIX = /^\s*(\d{1,2})\/(\d{1,2})(?:\s*\([^)]{1,8}\))?/;
const NAIVE_STAMP = /^(\d{4})-(\d{2})-(\d{2})/;
const OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/;

export interface CalendarParts {
    year: number | null;
    month: number;
    day: number;
}

function validParts(year: number | null, month: number, day: number): CalendarParts | null {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const probe = new Date(year ?? 2024, month - 1, day);
    if (probe.getMonth() !== month - 1 || probe.getDate() !== day) return null;
    if (year != null && probe.getFullYear() !== year) return null;
    return { year, month, day };
}

export function titleCalendarParts(title: string | null | undefined): CalendarParts | null {
    if (!title) return null;
    const iso = ISO_PREFIX.exec(title);
    if (iso) return validParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    const md = MD_PREFIX.exec(title);
    if (md) return validParts(null, Number(md[1]), Number(md[2]));
    return null;
}

/** 서울 달력의 오늘. 시각은 로컬 자정으로 둔다. */
export function seoulToday(now = new Date()): Date {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(now);
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);
    return new Date(year, month - 1, day);
}

function sameCalendarDay(parts: CalendarParts, day: Date): boolean {
    if (parts.year != null && parts.year !== day.getFullYear()) return false;
    return parts.month === day.getMonth() + 1 && parts.day === day.getDate();
}

function seoulPartsFromInstant(instant: Date): CalendarParts | null {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(instant);
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);
    return validParts(year, month, day);
}

function createdOnDay(createdAt: string | null | undefined, day: Date): boolean {
    if (!createdAt) return false;
    const text = createdAt.trim();
    if (!text) return false;
    if (OFFSET.test(text)) {
        const parsed = new Date(text);
        if (Number.isNaN(parsed.getTime())) return false;
        const parts = seoulPartsFromInstant(parsed);
        return parts != null && sameCalendarDay(parts, day);
    }
    const naive = NAIVE_STAMP.exec(text);
    if (!naive) return false;
    return Number(naive[1]) === day.getFullYear()
        && Number(naive[2]) === day.getMonth() + 1
        && Number(naive[3]) === day.getDate();
}

export function programIsForDay(program: WodDateSource | null | undefined, day: Date): boolean {
    if (!program) return false;
    const titled = titleCalendarParts(program.title);
    if (titled) return sameCalendarDay(titled, day);
    return createdOnDay(program.created_at, day);
}
