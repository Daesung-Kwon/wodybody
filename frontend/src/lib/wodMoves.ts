import type { ProgramExercise } from '../types';

export interface WodMove {
    reps: string;
    name: string;
}

export function movesFromExercises(exercises: ProgramExercise[] | undefined): WodMove[] {
    if (!exercises || exercises.length === 0) return [];
    return exercises.map((exercise) => ({
        reps: exercise.target_value || '',
        name: exercise.name,
    }));
}

export function patternLabel(workoutType?: string | null, targetValue?: string | null): string | null {
    if (workoutType === 'time_based' || workoutType === 'time_cap') return 'AMRAP';
    if (workoutType === 'rep_based' || workoutType === 'round_based') return 'For Time';
    if (targetValue && /amrap/i.test(targetValue)) return 'AMRAP';
    if (targetValue && /for time/i.test(targetValue)) return 'For Time';
    return null;
}
