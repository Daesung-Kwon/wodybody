import type { CatalogMovement } from './catalogTypes';

/** CDO-approved 24 rigid-body 3D guide clips. IDs match the SVG motion catalog. */
export const MOVEMENT_VIDEO_IDS = [
    'squat',
    'jump-squat',
    'lunge',
    'step-up',
    'push-up',
    'burpee',
    'jumping-jack',
    'high-knees',
    'mountain-climber',
    'plank',
    'sit-up',
    'glute-bridge',
    'superman',
    'hollow-hold',
    'shoulder-tap',
    'pull-up',
    'bent-over-row',
    'overhead-press',
    'thruster',
    'deadlift',
    'swing',
    'jump-rope',
    'box-jump',
    'calf-raise',
] as const;

export type MovementVideoId = (typeof MOVEMENT_VIDEO_IDS)[number];

const MOVEMENT_VIDEO_ID_SET: ReadonlySet<string> = new Set(MOVEMENT_VIDEO_IDS);

export function isMovementVideoId(id: string | undefined): id is MovementVideoId {
    return Boolean(id && MOVEMENT_VIDEO_ID_SET.has(id));
}

export function movementVideoSrc(id: MovementVideoId): string {
    return `/videos/movements/${id}.mp4`;
}

export function movementPosterSrc(id: MovementVideoId): string {
    return `/videos/movements/${id}-poster.webp`;
}

/**
 * Catalog rows use specific IDs (`air-squat`) while clips use the canonical
 * motion ID (`squat`). Prefer an exact catalog ID, then the movement's svgId.
 */
export function resolveMovementVideoId(
    movement: Pick<CatalogMovement, 'id' | 'svgId'> | undefined,
): MovementVideoId | undefined {
    if (!movement) return undefined;
    if (isMovementVideoId(movement.id)) return movement.id;
    if (isMovementVideoId(movement.svgId)) return movement.svgId;
    return undefined;
}
