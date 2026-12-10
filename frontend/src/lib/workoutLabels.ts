/**
 * 화면에 보여줄 난이도·강도 라벨.
 * 저장값과 API 값은 영어 그대로 두고, 모르는 값은 원문을 그대로 보여 준다.
 */

const DIFFICULTY_LABELS: Record<string, string> = {
    beginner: '초급',
    intermediate: '중급',
    advanced: '고급',
};

const INTENSITY_LABELS: Record<string, string> = {
    easy: '쉬움',
    moderate: '보통',
    hard: '어려움',
};

export function difficultyLabel(value: string | null | undefined): string | null {
    if (!value) return null;
    return DIFFICULTY_LABELS[value] ?? value;
}

export function intensityLabel(value: string | null | undefined): string | null {
    if (!value) return null;
    return INTENSITY_LABELS[value] ?? value;
}
