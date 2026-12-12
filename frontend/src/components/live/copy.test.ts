import { describe, expect, it } from 'vitest';
import { formatMmSs, isJoinRequired, mapLiveError } from './copy';
import { motion, tokens } from './tokens';

describe('live copy', () => {
    it('formats timers as minutes and seconds', () => {
        expect(formatMmSs(462_000)).toBe('07:42');
        expect(formatMmSs(600_000)).toBe('10:00');
        expect(formatMmSs(9_000)).toBe('00:09');
        expect(formatMmSs(-20)).toBe('00:00');
        expect(formatMmSs(462_900)).not.toContain('.');
    });

    it('maps server text to Korean guidance', () => {
        const notice = mapLiveError(new Error('database connection refused pq timeout'));
        expect(notice.title).toBe('요청에 실패했습니다');
        expect(notice.reason).toBe('연결을 확인하고 다시 시도하세요.');
        expect(`${notice.title} ${notice.reason}`).not.toMatch(/database|timeout|pq/i);

        expect(mapLiveError(new Error('이미 종료된 세션입니다')).title).toBe('이미 종료된 세션입니다');
        expect(mapLiveError('로그인이 필요합니다').title).toBe('로그인이 필요합니다');
        expect(isJoinRequired(new Error('이 세션의 호스트이거나 참가자여야 합니다'))).toBe(true);
        expect(isJoinRequired(new Error('database connection refused pq timeout'))).toBe(false);
    });
});

describe('live motion budget', () => {
    it('stays inside the live timing caps', () => {
        const values = [
            motion.pressMs,
            motion.stateMs,
            motion.screenEnterMs,
            motion.screenExitMs,
            motion.sheetEnterMs,
            motion.sheetExitMs,
            motion.fullscreenEnterMs,
            motion.fullscreenExitMs,
        ];
        for (const value of values) expect(value).toBeLessThanOrEqual(motion.maxMs);
        expect(motion.pressMs).toBeGreaterThanOrEqual(80);
        expect(motion.pressMs).toBeLessThanOrEqual(100);
        expect(motion.screenEnterMs).toBeGreaterThanOrEqual(150);
        expect(motion.screenEnterMs).toBeLessThanOrEqual(200);
        expect(motion.sheetEnterMs).toBe(200);
        expect(motion.sheetExitMs).toBe(150);
        expect(motion.fullscreenEnterMs).toBe(200);
        expect(motion.fullscreenExitMs).toBe(150);
        expect(motion.easing).toBe('cubic-bezier(0, 0, 0.2, 1)');
        expect(tokens.action).toBe('#38BDF8');
        expect(tokens.live).toBe('#FF5A63');
        expect(tokens.bg.canvas).toBe('#000000');
    });
});
