/** 공개 랜딩(헤더·멤버십·푸터·알림 등록 완료) KO/EN 문구. WOD 카드 문구는 LandingPage에서 lang으로 직접 고른다. */
import type { Lang } from '../../lib/locale';

export interface LandingCopy {
    login: string;
    membership: string;
    standardName: string;
    standardDetail: string;
    aiPtName: string;
    aiPtDetail: string;
    notify: string;
    terms: string;
    privacy: string;
    priceRange: (low: number, high: number) => string;
    doneTitle: string;
    doneLead: string;
    doneBody: string;
    close: string;
}

const krw = (value: number) => value.toLocaleString('ko-KR');

export const LANDING_COPY: Record<Lang, LandingCopy> = {
    ko: {
        login: '로그인',
        membership: '멤버십',
        standardName: '스탠다드',
        standardDetail: '크루 방과 내 수준에 맞춘 WOD',
        aiPtName: 'AI 전담 PT',
        aiPtDetail: '내 자세를 보고 실시간으로 코칭',
        notify: '알림 받기',
        terms: '이용약관',
        privacy: '개인정보처리방침',
        priceRange: (low, high) => `₩${krw(low)}~₩${krw(high)}/월`,
        doneTitle: '관심 등록 완료',
        doneLead: '현재 준비 중인 기능입니다',
        doneBody: '정식 출시 시 WodyBody 홈에서 가장 먼저 안내해 드릴게요. 별도 개인정보는 수집하지 않습니다.',
        close: '닫기',
    },
    en: {
        login: 'Log in',
        membership: 'Membership',
        standardName: 'Standard',
        standardDetail: 'Crew rooms and WODs matched to your level',
        aiPtName: 'AI personal trainer',
        aiPtDetail: 'Real-time coaching based on your form',
        notify: 'Notify me',
        terms: 'Terms of Service',
        privacy: 'Privacy Policy',
        priceRange: (low, high) => `₩${krw(low)}~₩${krw(high)}/mo`,
        doneTitle: 'Interest registered',
        doneLead: 'This feature is in development',
        doneBody: "We'll announce it first on the WodyBody home when it launches. No personal information is collected.",
        close: 'Close',
    },
};
