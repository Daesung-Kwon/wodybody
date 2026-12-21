import type { Lang } from './locale';
import type { ActiveMove, MeasureUnit, MovementSwap, PoolWod } from './catalogTypes';
import { getMovement } from './catalog';

export function parseLeadingNumber(text: string): number | null {
    const match = text.match(/(\d+(?:\.\d+)?)/);
    if (!match) return null;
    const value = Number(match[1]);
    return Number.isFinite(value) ? value : null;
}

export function formatMeasure(value: number, unit: MeasureUnit, lang: Lang): string {
    const rounded = Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
    if (unit === 'seconds') return lang === 'ko' ? `${rounded}초` : `${rounded} sec`;
    if (unit === 'meters') return lang === 'ko' ? `${rounded}미터` : `${rounded} m`;
    return lang === 'ko' ? `${rounded}회` : `${rounded} reps`;
}

export function compactMeasure(displayValue: string): string {
    const value = parseLeadingNumber(displayValue);
    if (value == null) return displayValue;
    if (/초|sec/i.test(displayValue)) return displayValue.includes('sec') ? `${value}s` : `${value}초`;
    if (/미터|\bm\b/i.test(displayValue)) return displayValue.includes(' m') || displayValue.endsWith('m')
        ? `${value}m`
        : `${value}미터`;
    return String(value);
}

export function applySwapConversion(
    current: { value: number; unit: MeasureUnit; repsLabel: string },
    swap: MovementSwap,
    lang: Lang,
): { value: number; unit: MeasureUnit; displayValue: string } {
    if (swap.unit === 'seconds' && swap.fixedSeconds != null) {
        return {
            value: swap.fixedSeconds,
            unit: 'seconds',
            displayValue: formatMeasure(swap.fixedSeconds, 'seconds', lang),
        };
    }
    if (swap.unit === 'meters') {
        const value = Math.max(1, Math.round(current.value * swap.repMultiplier));
        return { value, unit: 'meters', displayValue: formatMeasure(value, 'meters', lang) };
    }
    const value = Math.max(1, Math.round(current.value * swap.repMultiplier));
    if (swap.repMultiplier === 1 && current.unit === 'reps' && swap.unit === 'reps') {
        return { value: current.value, unit: 'reps', displayValue: current.repsLabel };
    }
    return { value, unit: 'reps', displayValue: formatMeasure(value, 'reps', lang) };
}

export function baseMovesFromWod(wod: PoolWod, lang: Lang): ActiveMove[] {
    return wod.movements.map((item, slot) => {
        const movement = getMovement(item.movementId);
        const unit = movement?.measureUnit ?? 'reps';
        const value = parseLeadingNumber(item.reps[lang]) ?? parseLeadingNumber(item.reps.ko) ?? 0;
        return {
            slot,
            movementId: item.movementId,
            originalId: item.movementId,
            swapped: false,
            value,
            unit,
            displayValue: item.reps[lang],
            name: movement?.name ?? { ko: item.movementId, en: item.movementId },
        };
    });
}

export function swapMove(
    moves: ActiveMove[],
    slot: number,
    swap: MovementSwap,
    lang: Lang,
): ActiveMove[] {
    const target = getMovement(swap.targetId);
    if (!target) return moves;
    return moves.map((move) => {
        if (move.slot !== slot) return move;
        const converted = applySwapConversion(
            { value: move.value, unit: move.unit, repsLabel: move.displayValue },
            swap,
            lang,
        );
        return {
            ...move,
            movementId: target.id,
            swapped: target.id !== move.originalId,
            value: converted.value,
            unit: converted.unit,
            displayValue: converted.displayValue,
            name: target.name,
        };
    });
}

export function relocalizeMoves(moves: ActiveMove[], wod: PoolWod, lang: Lang): ActiveMove[] {
    return moves.map((move) => {
        const movement = getMovement(move.movementId);
        const original = wod.movements[move.slot];
        if (!move.swapped && original) {
            return {
                ...move,
                displayValue: original.reps[lang],
                name: movement?.name ?? move.name,
            };
        }
        return {
            ...move,
            displayValue: formatMeasure(move.value, move.unit, lang),
            name: movement?.name ?? move.name,
        };
    });
}

export function swapStorageKey(dayKey: string, track: string): string {
    return `wb-swaps:${dayKey}:${track}`;
}

export interface StoredSwap {
    slot: number;
    movementId: string;
    value: number;
    unit: MeasureUnit;
}

export function readStoredSwaps(dayKey: string, track: string): StoredSwap[] {
    try {
        const raw = localStorage.getItem(swapStorageKey(dayKey, track));
        if (!raw) return [];
        const parsed = JSON.parse(raw) as StoredSwap[];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function persistSwaps(dayKey: string, track: string, moves: ActiveMove[]): void {
    const stored: StoredSwap[] = moves
        .filter((move) => move.swapped)
        .map((move) => ({
            slot: move.slot,
            movementId: move.movementId,
            value: move.value,
            unit: move.unit,
        }));
    try {
        localStorage.setItem(swapStorageKey(dayKey, track), JSON.stringify(stored));
    } catch {
        /* ignore */
    }
}

export function applyStoredSwaps(moves: ActiveMove[], stored: StoredSwap[], lang: Lang): ActiveMove[] {
    if (stored.length === 0) return moves;
    return moves.map((move) => {
        const found = stored.find((item) => item.slot === move.slot);
        if (!found) return move;
        const target = getMovement(found.movementId);
        if (!target) return move;
        return {
            ...move,
            movementId: target.id,
            swapped: target.id !== move.originalId,
            value: found.value,
            unit: found.unit,
            displayValue: formatMeasure(found.value, found.unit, lang),
            name: target.name,
        };
    });
}

