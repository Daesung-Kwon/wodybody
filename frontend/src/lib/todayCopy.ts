import type { Lang } from './locale';
import type { TrackId } from './catalogTypes';

export interface TodayCopy {
    pageTitle: string;
    todayWorkout: string;
    another: string;
    skip: string;
    start: string;
    tracks: Record<TrackId, string>;
    swapBadge: string;
    swappedStatus: (from: string, to: string) => string;
    empty: string;
    emptyCta: string;
    errorCached: string;
    retry: string;
    noGear: string;
    demo: string;
    swapAction: string;
    startFrame: string;
    endFrame: string;
    close: string;
    crew: string;
    crewSub: string;
    streak: (n: number) => string;
    weekCount: (n: number) => string;
    done: string;
    history: string;
    loading: string;
    aiConsent: string;
    aiWithdraw: string;
    nav: Record<string, string>;
    noEquipment: string;
    equipment: Record<string, string>;
    weekdays: readonly string[];
    dateLine: (day: Date) => string;
}

function koreanObjectParticle(word: string): string {
    const last = word.charCodeAt(word.length - 1);
    if (last < 0xac00 || last > 0xd7a3) return '를';
    return (last - 0xac00) % 28 === 0 ? '를' : '을';
}

function koreanRoParticle(word: string): string {
    const last = word.charCodeAt(word.length - 1);
    if (last < 0xac00 || last > 0xd7a3) return '로';
    const jong = (last - 0xac00) % 28;
    return jong === 0 || jong === 8 ? '로' : '으로';
}

const KO_WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'] as const;
const EN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const EN_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export const TODAY_COPY: Record<Lang, TodayCopy> = {
    ko: {
        pageTitle: '오늘',
        todayWorkout: '오늘의 운동',
        another: '다른 운동',
        skip: '건너뛰기',
        start: '운동 시작하기',
        tracks: { starter: '입문', bodyweight: '맨몸', dumbbell: '덤벨' },
        swapBadge: '대안',
        swappedStatus: (from, to) => `${from}${koreanObjectParticle(from)} ${to}${koreanRoParticle(to)} 바꿨습니다.`,
        empty: '오늘 배정된 운동이 없습니다.',
        emptyCta: '기록 보기',
        errorCached: '운동을 불러오지 못했습니다. 마지막으로 받은 운동을 보여 줍니다.',
        retry: '다시 시도',
        noGear: '장비나 장소가 없으면',
        demo: '10초 동작 영상 보기 ↗',
        swapAction: '이 동작으로 바꾸기',
        startFrame: '시작',
        endFrame: '끝',
        close: '닫기',
        crew: '크루와 함께하기',
        crewSub: '링크 하나로 같은 타이머 시작',
        streak: (n) => `${n}일 연속`,
        weekCount: (n) => `이번 주 ${n}/7`,
        done: '오늘 완료',
        history: '기록 보기',
        loading: '오늘 화면 불러오는 중',
        aiConsent: 'AI 추천 동의',
        aiWithdraw: '동의 철회',
        nav: {
            today: '오늘',
            history: '기록',
            library: '라이브러리',
            burnfat: 'BurnFat',
            preferences: '설정',
        },
        noEquipment: '장비 없음',
        equipment: {
            none: '장비 없음',
            dumbbell: '덤벨',
            backpack: '백팩',
            'chair-or-step': '의자',
            'pullup-bar': '철봉',
            box: '박스',
            'jump-rope': '줄넘기',
            barbell: '바벨',
            'towel-or-door': '수건과 문',
        },
        weekdays: ['일', '월', '화', '수', '목', '금', '토'],
        dateLine: (day) => `${day.getMonth() + 1}월 ${day.getDate()}일 ${KO_WEEKDAYS[day.getDay()]}`,
    },
    en: {
        pageTitle: 'Today',
        todayWorkout: "Today's WOD",
        another: 'Another WOD',
        skip: 'Skip',
        start: 'Start workout',
        tracks: { starter: 'Starter', bodyweight: 'Bodyweight', dumbbell: 'Dumbbell' },
        swapBadge: 'Swap',
        swappedStatus: (from, to) => `Swapped ${from} to ${to}.`,
        empty: 'No workout is assigned today.',
        emptyCta: 'View history',
        errorCached: 'Could not load the workout. Showing the last received workout.',
        retry: 'Try again',
        noGear: 'If gear or space is missing',
        demo: 'Watch 10s demo ↗',
        swapAction: 'Swap',
        startFrame: 'Start',
        endFrame: 'End',
        close: 'Close',
        crew: 'Train with crew',
        crewSub: 'Start the same timer from one link',
        streak: (n) => `${n}-day streak`,
        weekCount: (n) => `This week ${n}/7`,
        done: 'Done today',
        history: 'View history',
        loading: 'Loading today',
        aiConsent: 'AI recommendation consent',
        aiWithdraw: 'Withdraw consent',
        nav: {
            today: 'Today',
            history: 'History',
            library: 'Library',
            burnfat: 'BurnFat',
            preferences: 'Settings',
        },
        noEquipment: 'No gear',
        equipment: {
            none: 'No gear',
            dumbbell: 'Dumbbell',
            backpack: 'Backpack',
            'chair-or-step': 'Chair',
            'pullup-bar': 'Pull-up bar',
            box: 'Box',
            'jump-rope': 'Jump rope',
            barbell: 'Barbell',
            'towel-or-door': 'Towel and door',
        },
        weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        dateLine: (day) => `${EN_WEEKDAYS[day.getDay()]}, ${EN_MONTHS[day.getMonth()]} ${day.getDate()}`,
    },
};

export function equipmentLabel(equipment: string[] | undefined, lang: Lang): string {
    const copy = TODAY_COPY[lang];
    if (!equipment || equipment.length === 0 || equipment.every((item) => item === 'none')) {
        return copy.noEquipment;
    }
    return equipment.map((item) => copy.equipment[item] ?? item).join(', ');
}

export function demoSearchUrl(query: string): string {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
