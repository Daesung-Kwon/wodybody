import { describe, expect, it } from 'vitest';
import { SVG_MOTIONS } from '../../lib/catalog';
import { MOTION_VIEWBOX } from './MotionGuide';

function numbers(paths: string): { xs: number[]; ys: number[] } {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const attr of paths.matchAll(/(?:x1|x2|cx)="([^"]+)"/g)) xs.push(Number(attr[1]));
    for (const attr of paths.matchAll(/(?:y1|y2|cy)="([^"]+)"/g)) ys.push(Number(attr[1]));
    for (const pts of paths.matchAll(/points="([^"]+)"/g)) {
        const vals = pts[1].trim().split(/[\s,]+/).map(Number);
        for (let i = 0; i < vals.length; i += 2) {
            xs.push(vals[i]);
            ys.push(vals[i + 1]);
        }
    }
    return { xs, ys };
}

describe('motion guide viewBox', () => {
    it('pads every catalog SVG so joints stay inside the frame', () => {
        const [minX, minY, width, height] = MOTION_VIEWBOX.split(' ').map(Number);
        const maxX = minX + width;
        const maxY = minY + height;
        for (const motion of SVG_MOTIONS) {
            for (const paths of [motion.frame1Paths, motion.frame2Paths]) {
                const { xs, ys } = numbers(paths);
                expect(Math.min(...xs) - 4).toBeGreaterThanOrEqual(minX);
                expect(Math.max(...xs) + 4).toBeLessThanOrEqual(maxX);
                expect(Math.min(...ys) - 4).toBeGreaterThanOrEqual(minY);
                expect(Math.max(...ys) + 4).toBeLessThanOrEqual(maxY);
            }
        }
    });
});
