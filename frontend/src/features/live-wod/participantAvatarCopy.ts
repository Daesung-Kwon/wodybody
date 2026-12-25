export const PARTICIPANT_AVATAR_COPY = {
    me: '나',
    waiting: '대기',
    live: '운동 중',
    done: '완주',
    membersTogether: '함께하는 멤버',
    cumulativeJoined: '누적 참여',
    cumulativeCompleted: '누적 완주',
    overflowSuffix: '명',
    collapse: '접기',
    expandAll: '전체 멤버 보기',
    empty: '아직 참가한 멤버가 없습니다',
    loading: '멤버를 불러오는 중',
    error: '멤버 목록을 불러오지 못했습니다. 다시 시도해 주세요',
    retry: '다시 시도',
    doneLegend: '완주 배지',
    scrollForMore: '아래로 스크롤해 멤버 더 보기',
} as const;

export function formatLiveCount(value: number): string {
    return value.toLocaleString('ko-KR');
}

export function overflowLabel(count: number): string {
    return `+${count}${PARTICIPANT_AVATAR_COPY.overflowSuffix}`;
}

export function todayCompletedLabel(completed: number, joined: number): string {
    return `오늘 완주 ${completed} / ${joined}명`;
}

export function avatarAriaLabel(nickname: string, state: 'waiting' | 'live' | 'done', isMe: boolean): string {
    const name = isMe ? `${PARTICIPANT_AVATAR_COPY.me} ${nickname}` : nickname;
    if (state === 'done') return `${name} ${PARTICIPANT_AVATAR_COPY.done}`;
    if (state === 'live') return `${name} ${PARTICIPANT_AVATAR_COPY.live}`;
    return `${name} ${PARTICIPANT_AVATAR_COPY.waiting}`;
}
