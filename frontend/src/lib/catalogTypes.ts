import type { Lang } from './locale';

export type TrackId = 'starter' | 'bodyweight' | 'dumbbell';
export type MeasureUnit = 'reps' | 'seconds' | 'meters';

export interface LocalizedText {
    ko: string;
    en: string;
}

export interface MovementSwap {
    targetId: string;
    reason: LocalizedText;
    repMultiplier: number;
    unit: MeasureUnit;
    conversion: string;
    fixedSeconds?: number;
}

export interface CatalogMovement {
    id: string;
    name: LocalizedText;
    category: string;
    equipment: string[];
    difficulty: string;
    cues: { ko: string[]; en: string[] };
    swaps: MovementSwap[];
    svgId: string;
    demoQuery: LocalizedText;
    measureUnit: MeasureUnit;
}

export interface PoolMovementRef {
    movementId: string;
    reps: LocalizedText;
}

export interface PoolWod {
    dayIndex: number;
    track: TrackId;
    title: LocalizedText;
    format: string;
    durationMinutes: number;
    metaLine: LocalizedText;
    stimulus: LocalizedText;
    movements: PoolMovementRef[];
    rounds?: number;
}

export interface SvgMotion {
    id: string;
    label: LocalizedText;
    viewBox: string;
    frameLabels: {
        frame1: LocalizedText;
        frame2: LocalizedText;
    };
    frame1Paths: string;
    frame2Paths: string;
}

export interface ActiveMove {
    slot: number;
    movementId: string;
    originalId: string;
    swapped: boolean;
    value: number;
    unit: MeasureUnit;
    displayValue: string;
    name: LocalizedText;
}

export function t(text: LocalizedText, lang: Lang): string {
    return text[lang];
}

export const TRACKS: readonly TrackId[] = ['starter', 'bodyweight', 'dumbbell'];

export function isTrackId(value: unknown): value is TrackId {
    return value === 'starter' || value === 'bodyweight' || value === 'dumbbell';
}
