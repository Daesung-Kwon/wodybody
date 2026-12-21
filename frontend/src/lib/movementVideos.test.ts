import { describe, expect, it } from 'vitest';
import { getMovement } from './catalog';
import {
    MOVEMENT_VIDEO_IDS,
    isMovementVideoId,
    movementPosterSrc,
    movementVideoSrc,
    resolveMovementVideoId,
} from './movementVideos';

describe('movementVideos', () => {
    it('exposes the 24 CDO-approved clip IDs and static asset paths', () => {
        expect(MOVEMENT_VIDEO_IDS).toHaveLength(24);
        expect(isMovementVideoId('squat')).toBe(true);
        expect(isMovementVideoId('air-squat')).toBe(false);
        expect(movementVideoSrc('plank')).toBe('/videos/movements/plank.mp4');
        expect(movementPosterSrc('plank')).toBe('/videos/movements/plank-poster.webp');
    });

    it('maps catalog IDs onto the canonical clip ID', () => {
        expect(resolveMovementVideoId(getMovement('plank'))).toBe('plank');
        expect(resolveMovementVideoId(getMovement('air-squat'))).toBe('squat');
        expect(resolveMovementVideoId(getMovement('squat-jump'))).toBe('jump-squat');
        expect(
            resolveMovementVideoId({
                id: 'custom-move',
                svgId: 'custom-move',
            }),
        ).toBeUndefined();
    });
});
