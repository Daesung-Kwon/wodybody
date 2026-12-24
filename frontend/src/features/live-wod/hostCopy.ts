export const HOST_COPY = {
    createTitle: '방 만들기',
    headlineLine1: '링크 하나로 같이 운동하고',
    headlineLine2: '출석까지 자동으로 쌓입니다.',
    roomName: '방 이름',
    roomNamePlaceholder: '아침 6시 홈트방',
    startTime: '시작 시간',
    startTimePlaceholder: '매일 오전 6:00',
    todayWorkout: '오늘의 운동',
    todayWorkoutAuto: '오늘의 운동 자동 배정',
    todayWorkoutPool: '풀에서 고르기',
    defaultBadge: '기본',
    workoutHelper: '입문, 맨몸, 덤벨 3트랙을 30일 풀에서 매일 배정합니다.',
    poolDay: '풀 날짜',
    poolDayHelper: '30일 WOD 풀에서 원하는 날을 고릅니다.',
    createCta: '고정 링크 만들기',
    createHelper: '링크를 만들면 멤버 초대 링크와 방장 관리 링크가 따로 발급됩니다.',
    createdTitle: '링크가 발급되었습니다',
    saveHostLink: '이 링크를 저장하세요. 방장 관리 링크는 다시 표시되지 않습니다.',
    hostSavedOnDevice: '방장 권한은 이 기기에 저장됩니다.',
    copyHostBeforeLeave: '방장 관리 링크를 아직 복사하지 않았습니다. 이 링크는 다시 표시되지 않습니다.',
    inviteLink: '멤버 초대 링크',
    hostLink: '방장 관리 링크',
    copy: '복사',
    copied: '복사했습니다',
    openHost: '방장 대시보드 열기',
    back: '뒤로',
    copyLink: '링크 복사',
    startWorkout: '운동 시작',
    restartWorkout: '다시 시작',
    endWorkout: '종료',
    endConfirmTitle: '오늘 운동을 종료할까요?',
    endConfirmBody: '종료하면 참여자 화면의 완주 버튼이 닫힙니다.',
    endConfirmCta: '종료하기',
    cancel: '취소',
    joined: '참여',
    completed: '완주',
    waitingBadge: '대기 중',
    week: '주간',
    weekCompleted: '주간 완주',
    tabToday: '오늘 출석',
    tabWeek: '주간 현황',
    colMember: '멤버',
    colWeek: '최근 7일',
    colToday: '오늘',
    absent: '미참여',
    emptyTitle: '아직 출석한 멤버가 없습니다.',
    emptyHint: '초대 링크를 단톡방에 공유하면 출석이 자동으로 쌓입니다.',
    copyInvite: '초대 링크 복사',
    copySummary: '오늘 완주 요약 복사',
    previewSummary: '요약 미리보기',
    copyCsv: '출석부 CSV 복사',
    fakeDoor: '무료 방 10명 한도 도달, Pro로 인원 제한 풀기',
    fakeDoorTitle: '관심 등록',
    fakeDoorBody: '결제는 연결되어 있지 않습니다. 인원 제한 해제에 관심이 있으면 이 안내만 확인해 주세요.',
    fakeDoorClose: '확인',
    summaryTitle: '카톡용 완주 요약',
    copyKakao: '카톡용 텍스트 복사',
    copyKakaoHint: '복사 후 단톡방에 바로 붙여 넣으세요.',
    close: '닫기',
    loading: '출석부를 불러오는 중',
    retry: '다시 시도',
    unauthorizedTitle: '방장 권한이 필요합니다',
    unauthorizedHint: '방장 관리 링크를 붙여 넣거나, 로그인한 방장 계정으로 다시 열어 주세요.',
    pasteHostLink: '방장 관리 링크',
    pasteHostPlaceholder: '관리 링크를 붙여 넣으세요',
    openPasted: '관리 링크 열기',
    queryRejected: '방장 키는 주소의 쿼리스트링으로 받을 수 없습니다. 관리 링크의 # 뒤 값을 사용하세요.',
    network: '네트워크에 연결할 수 없습니다',
    notFound: '방을 찾을 수 없습니다',
    titleRequired: '방 이름을 입력해 주세요',
    mergeTitle: '중복 닉네임 병합',
    mergeHint: '같은 닉네임이 여러 기기로 기록되면 대표 참가자로 합칩니다.',
    mergeSource: '합칠 참가자',
    mergeTarget: '남길 참가자',
    mergePlaceholder: '참가자 선택',
    mergeCta: '병합하기',
    adjustTitle: '출석 정정',
    adjustJoined: '참여',
    adjustCompleted: '완주',
    adjustNone: '미참여',
    noSession: '오늘 회차가 없습니다. 운동을 시작하면 출석을 정정할 수 있습니다.',
    absentList: '최근 미참여',
    lastJoined: '마지막 참여',
    neverJoined: '참여 기록 없음',
    clipboardFallback: '복사가 되지 않으면 아래 글을 길게 눌러 복사하세요.',
    creating: '방을 만드는 중',
    sessionBusy: '회차를 바꾸는 중',
    previewTitle: '미리보기',
    previewLinksPending: '방을 만들면 멤버 초대 링크와 방장 관리 링크가 여기에 표시됩니다.',
    previewTracks: '3트랙 미리보기',
    weekOverview: '주간 현황',
} as const;

export const TRACK_LABEL: Record<'starter' | 'bodyweight' | 'dumbbell', string> = {
    starter: '입문',
    bodyweight: '맨몸',
    dumbbell: '덤벨',
};

export const START_TIME_PRESETS = ['매일 오전 6:00', '매일 오전 7:00', '평일 오전 6:00'] as const;

export const KO_WRAP = {
    wordBreak: 'keep-all',
    overflowWrap: 'break-word',
} as const;

const FORBIDDEN_DECORATORS = ['\u00B7', '\u2192', '\u2197'] as const;

export function containsForbiddenDecorators(text: string): boolean {
    return FORBIDDEN_DECORATORS.some((mark) => text.includes(mark));
}

export function hostCopyValues(): string[] {
    return Object.values(HOST_COPY);
}

export function poolDayLabel(day: number): string {
    return `Day ${day}`;
}

export function mergeOptionLabel(
    nickname: string,
    trackLabel: string,
    statusLabel: string,
    participantId: number,
): string {
    return `${nickname} (${trackLabel}, ${statusLabel}, #${participantId})`;
}
