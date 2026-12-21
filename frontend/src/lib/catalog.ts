import movementsJson from '../data/movements.json';
import wodsJson from '../data/daily-wods-30d.json';
import svgJson from '../data/svg-motions.json';
import type { CatalogMovement, PoolWod, SvgMotion, TrackId } from './catalogTypes';

interface MovementsFile {
    movements: CatalogMovement[];
}

interface WodsFile {
    days: number;
    tracks: TrackId[];
    wods: PoolWod[];
}

interface SvgFile {
    motions: SvgMotion[];
}

const movementsFile = movementsJson as MovementsFile;
const wodsFile = wodsJson as WodsFile;
const svgFile = svgJson as SvgFile;

const movementById = new Map(movementsFile.movements.map((item) => [item.id, item]));
const svgById = new Map(svgFile.motions.map((item) => [item.id, item]));
const wodByKey = new Map(wodsFile.wods.map((wod) => [`${wod.dayIndex}:${wod.track}`, wod]));

export const POOL_DAYS = wodsFile.days;
export const CATALOG_MOVEMENTS = movementsFile.movements;
export const SVG_MOTIONS = svgFile.motions;

export function getMovement(id: string): CatalogMovement | undefined {
    return movementById.get(id);
}

export function getPoolWod(dayIndex: number, track: TrackId): PoolWod | undefined {
    return wodByKey.get(`${dayIndex}:${track}`);
}

export function getSvgMotion(svgId: string | undefined): SvgMotion | undefined {
    if (!svgId) return undefined;
    return svgById.get(svgId);
}

/** 전용 SVG가 없으면 같은 패턴의 기본 동작으로 맞춘다. */
const FALLBACK_SVG: Record<string, string> = {
    squat: 'squat',
    'jump-squat': 'jump-squat',
    lunge: 'lunge',
    'step-up': 'step-up',
    'push-up': 'push-up',
    burpee: 'burpee',
    'jumping-jack': 'jumping-jack',
    'high-knees': 'high-knees',
    'mountain-climber': 'mountain-climber',
    plank: 'plank',
    'sit-up': 'sit-up',
    'glute-bridge': 'glute-bridge',
    superman: 'superman',
    'hollow-hold': 'hollow-hold',
    'shoulder-tap': 'shoulder-tap',
    'pull-up': 'pull-up',
    'bent-over-row': 'bent-over-row',
    'overhead-press': 'overhead-press',
    thruster: 'thruster',
    deadlift: 'deadlift',
    swing: 'swing',
    'jump-rope': 'jump-rope',
    'box-jump': 'box-jump',
    'calf-raise': 'calf-raise',
};

export function resolveSvgMotion(movement: CatalogMovement | undefined): SvgMotion | undefined {
    if (!movement) return undefined;
    return getSvgMotion(movement.svgId) ?? getSvgMotion(FALLBACK_SVG[movement.svgId]);
}

export function catalogHasTowelDoorDefaults(): boolean {
    const inDefaults = wodsFile.wods.some((wod) =>
        wod.movements.some((move) => move.movementId === 'towel-door-row'),
    );
    const inSwaps = movementsFile.movements.some((movement) =>
        movement.swaps.some((swap) => swap.targetId === 'towel-door-row'),
    );
    return inDefaults || inSwaps;
}
