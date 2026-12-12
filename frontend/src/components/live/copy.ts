import type { LiveDivision, LiveStatus, LiveWorkoutType, RankedAthlete } from '../../types/live';

export interface LiveNotice {
    title: string;
    reason: string;
}

const genericNotice: LiveNotice = {
    title: '요청에 실패했습니다',
    reason: '연결을 확인하고 다시 시도하세요.',
};

function rawMessage(raw: unknown): string {
    if (raw instanceof Error) return raw.message;
    if (typeof raw === 'string') return raw;
    return '';
}

/** 서버 원문을 화면에 올리지 않고 한국어 안내로만 바꾼다. */
export function mapLiveError(raw: unknown): LiveNotice {
    const message = rawMessage(raw);
    if (message.includes('로그인')) {
        return { title: '로그인이 필요합니다', reason: '다시 로그인한 뒤 시도하세요.' };
    }
    if (message.includes('찾을 수 없')) {
        return { title: '세션을 찾을 수 없습니다', reason: '번호를 확인하고 다시 시도하세요.' };
    }
    if (message.includes('종료된')) {
        return { title: '이미 종료된 세션입니다', reason: '새 세션을 만들거나 다른 번호로 참가하세요.' };
    }
    if (message.includes('지속') || message.includes('duration')) {
        return { title: '제한 시간을 확인하세요', reason: '10초에서 120분 사이로 입력하세요.' };
    }
    if (message.includes('reps_per_round') || message.includes('렙')) {
        return { title: '라운드당 렙을 확인하세요', reason: '비우거나 1에서 500 사이 정수로 입력하세요.' };
    }
    if (message.includes('디비전')) {
        return { title: '디비전을 선택하세요', reason: 'Rx 또는 Scaled 중 하나를 고르세요.' };
    }
    if (message.includes('유형')) {
        return { title: '운동 유형을 선택하세요', reason: 'AMRAP 또는 For Time 중 하나를 고르세요.' };
    }
    if (message.includes('제목')) {
        return { title: '세션 이름을 확인하세요', reason: '200자 이하로 입력하세요.' };
    }
    return genericNotice;
}

export function isJoinRequired(raw: unknown): boolean {
    const message = rawMessage(raw);
    return message.includes('호스트') || message.includes('참가자');
}

export function isMissingSession(raw: unknown): boolean {
    return rawMessage(raw).includes('찾을 수 없');
}

export function connectionLabel(connected: boolean): string {
    return connected ? '실시간 연결됨' : '연결 대기 중';
}

export function workoutLabel(type: LiveWorkoutType): string {
    return type === 'amrap' ? 'AMRAP' : 'For Time';
}

export function divisionLabel(division: LiveDivision): string {
    return division === 'rx' ? 'Rx' : 'Scaled';
}

export function durationLabel(seconds: number): string {
    if (seconds > 0 && seconds % 60 === 0) return `${seconds / 60}분`;
    return `${seconds}초`;
}

export function statusWord(status: LiveStatus): string {
    if (status === 'live') return '진행 중';
    if (status === 'lobby') return '시작 전';
    return '종료';
}

/** 타이머 표시. 소수 초는 보이지 않는다. */
export function formatMmSs(ms: number): string {
    const clamped = Math.max(0, ms);
    const totalSec = Math.floor(clamped / 1000);
    const minutes = Math.floor(totalSec / 60);
    const seconds = totalSec % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function myRecord(rounds: number, reps: number): string {
    return `${rounds} + ${reps}`;
}

export function scoreParts(row: RankedAthlete, workoutType: LiveWorkoutType): { main: string; unit: string | null } {
    if (workoutType === 'for_time' && row.finished && row.elapsed_ms !== null) {
        return { main: formatMmSs(row.elapsed_ms), unit: null };
    }
    return {
        main: `${row.rounds} + ${row.reps}`,
        unit: row.total_reps !== null ? `(${row.total_reps})` : null,
    };
}
