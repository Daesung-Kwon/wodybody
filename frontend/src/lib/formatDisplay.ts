/** 화면 숫자·날짜 표시. 저장값과 API 계약은 바꾸지 않는다. */

const WEEKDAY_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'] as const;

export function formatSeoulDateLine(day: Date): string {
    return `${day.getMonth() + 1}월 ${day.getDate()}일 ${WEEKDAY_LONG[day.getDay()]}`;
}

export function formatClock(seconds: number): string {
    const finite = Number.isFinite(seconds) ? seconds : 0;
    const safe = Math.max(0, Math.floor(finite));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatClockPadded(seconds: number): string {
    const finite = Number.isFinite(seconds) ? seconds : 0;
    const safe = Math.max(0, Math.floor(finite));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function formatMinutesSeconds(seconds: number): string {
    const finite = Number.isFinite(seconds) ? seconds : 0;
    const safe = Math.max(0, Math.round(finite));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    if (m <= 0) return `${s}초`;
    return `${m}분 ${s.toString().padStart(2, '0')}초`;
}

export function formatShortDate(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return `${parsed.getMonth() + 1}월 ${parsed.getDate()}일`;
}

export function formatKrwRange(low: number, high: number): string {
    return `₩${low.toLocaleString('ko-KR')}~₩${high.toLocaleString('ko-KR')}/월`;
}
