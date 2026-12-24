export const LIVE_ROOM_COPY = {
    loading: '방을 불러오는 중',
    nickname: '닉네임',
    nicknamePlaceholder: '닉네임을 입력하세요',
    enter: '입장하기',
    startWorkout: '운동 시작하기',
    complete: '완주 기록하기',
    completedBadge: '완주',
    waitingTitle: '곧 시작합니다',
    waitingNoSession: '방장이 오늘 운동을 열면 여기에 표시됩니다',
    waitingReady: '방장이 시작하면 함께 출발합니다',
    waitingJoined: '입장 완료. 방장이 시작하면 자동으로 카운트다운이 시작됩니다.',
    countdownLabel: '시작까지',
    elapsedLabel: '경과',
    joined: '참여',
    completed: '완주',
    emptyMembers: '아직 참가한 멤버가 없습니다',
    wodPreview: '오늘의 운동',
    retry: '다시 시도',
    notFound: '방 코드를 다시 확인해 주세요',
    goHome: '홈으로',
    network: '네트워크에 연결할 수 없습니다',
    roomFull: '방 인원이 가득 찼습니다',
    sessionEnded: '종료된 회차입니다',
    offline: '연결이 끊겼습니다',
    nicknameRequired: '닉네임을 입력해 주세요',
    endedHint: '오늘 운동이 끝났습니다',
    resultTime: '기록',
    membersTitle: '참가자',
} as const;

export function containsForbiddenDecorators(text: string): boolean {
    return text.includes('\u00B7') || text.includes('\u2192') || text.includes('\u2197');
}
