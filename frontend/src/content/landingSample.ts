/** 공개 랜딩용 정적 예시. 로그인 사용자 데이터가 아니다. */

export const LANDING_SAMPLE_WOD = {
    pattern: 'AMRAP',
    minutes: 20,
    difficulty: '중급',
    title: 'Engine 20',
    moves: [
        { reps: '15', name: '칼로리 로잉' },
        { reps: '12', name: '덤벨 스러스터 15kg' },
        { reps: '10', name: '버피 박스 점프 오버' },
        { reps: '200m', name: '러닝' },
    ],
} as const;
