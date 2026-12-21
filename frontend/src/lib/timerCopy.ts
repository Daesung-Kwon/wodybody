import type { Lang } from './locale';

export interface TimerCopy {
    fallbackTitle: string;
    close: string;
    sound: string;
    remaining: string;
    elapsed: string;
    round: (n: number) => string;
    pause: string;
    reset: string;
    resume: string;
    addRound: string;
    finish: string;
    retry: string;
    empty: string;
    backToday: string;
    home: string;
    saved: string;
    guestDone: string;
    roundsDone: (n: number) => string;
    history: string;
    loginToSave: string;
    movements: string;
    splits: string;
    loadError: string;
    saveError: string;
}

export const TIMER_COPY: Record<Lang, TimerCopy> = {
    ko: {
        fallbackTitle: '타이머',
        close: '닫기',
        sound: '소리',
        remaining: '남은 시간',
        elapsed: '경과 시간',
        round: (n) => `라운드 ${n}`,
        pause: '일시정지',
        reset: '리셋',
        resume: '계속하기',
        addRound: '라운드 +1',
        finish: '운동 완료',
        retry: '다시 시도',
        empty: '오늘 등록된 WOD가 없습니다',
        backToday: '오늘로 돌아가기',
        home: '홈으로',
        saved: '기록이 저장되었습니다',
        guestDone: '기록이 완료되었습니다',
        roundsDone: (n) => `${n}라운드`,
        history: '기록 보기',
        loginToSave: '로그인해서 저장',
        movements: '동작',
        splits: '구간 기록',
        loadError: '타이머를 불러오지 못했습니다',
        saveError: '완료 기록에 실패했습니다',
    },
    en: {
        fallbackTitle: 'Timer',
        close: 'Close',
        sound: 'Sound',
        remaining: 'Time remaining',
        elapsed: 'Elapsed time',
        round: (n) => `Round ${n}`,
        pause: 'Pause',
        reset: 'Reset',
        resume: 'Resume',
        addRound: 'Round +1',
        finish: 'Finish workout',
        retry: 'Try again',
        empty: 'No WOD is assigned today',
        backToday: 'Back to today',
        home: 'Home',
        saved: 'Record saved',
        guestDone: 'Workout complete',
        roundsDone: (n) => `${n} ${n === 1 ? 'round' : 'rounds'}`,
        history: 'View history',
        loginToSave: 'Log in to save',
        movements: 'Movements',
        splits: 'Splits',
        loadError: 'Could not load the timer',
        saveError: 'Could not save the record',
    },
};
