import { afterEach, describe, expect, it } from 'vitest';
import {
    getOffsetMs,
    getSyncedNowMs,
    getSyncDiagnostics,
    recordSample,
    recordServerNowSample,
    resetClockSync,
} from './clockSync';

const LW4_TARGET_MS = 300;

function mulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state += 0x6d2b79f5;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function recordSymmetricSample(trueNowMs: number, clientSkewMs: number, rttMs: number, stampBiasMs = 0): void {
    const requestSentMs = trueNowMs + clientSkewMs;
    const serverNowMs = trueNowMs + rttMs / 2 + stampBiasMs;
    const responseReceivedMs = requestSentMs + rttMs;
    recordSample({ requestSentMs, responseReceivedMs, serverNowMs });
}

afterEach(() => {
    resetClockSync();
});

describe('clockSync', () => {
    it('falls back to 0ms offset when no server timestamp has been recorded', () => {
        expect(getOffsetMs()).toBe(0);
        expect(getSyncedNowMs(1_700_000_000_000)).toBe(1_700_000_000_000);
        expect(getSyncDiagnostics()).toEqual({
            sampleCount: 0,
            medianOffsetMs: 0,
            halfRttErrorBoundMs: 0,
        });
        recordServerNowSample(100, 180, undefined);
        recordServerNowSample(100, 180, null);
        expect(getSyncDiagnostics().sampleCount).toBe(0);
        expect(getOffsetMs()).toBe(0);
    });

    it('compensates RTT/2 so a single symmetric sample recovers the client skew', () => {
        recordSymmetricSample(10_000, 10_000, 120);
        expect(getOffsetMs()).toBe(-10_000);
        expect(getSyncedNowMs(20_000)).toBe(10_000);
        expect(getSyncDiagnostics().halfRttErrorBoundMs).toBe(60);
    });

    it('keeps synced clock error within 300ms under ±10s skew and 80-600ms RTT jitter', () => {
        const random = mulberry32(20261224);
        const skews = [10_000, -10_000, 7_500, -4_200];

        for (const skew of skews) {
            resetClockSync();
            let trueNow = 1_700_000_000_000;
            for (let i = 0; i < 12; i += 1) {
                const rttMs = 80 + random() * 520;
                recordSymmetricSample(trueNow, skew, rttMs);
                trueNow += 250;
            }
            const localNow = trueNow + skew;
            const errorMs = Math.abs(getSyncedNowMs(localNow) - trueNow);
            const diagnostics = getSyncDiagnostics();
            expect(diagnostics.sampleCount).toBe(12);
            expect(errorMs).toBeLessThanOrEqual(LW4_TARGET_MS);
            expect(diagnostics.halfRttErrorBoundMs).toBeGreaterThan(0);
            expect(diagnostics.halfRttErrorBoundMs).toBeLessThanOrEqual(300);
        }
    });

    it('rejects a single-packet spike outlier via the rolling median', () => {
        const skew = 10_000;
        let trueNow = 5_000_000;
        for (let i = 0; i < 9; i += 1) {
            recordSymmetricSample(trueNow, skew, 90 + i * 20);
            trueNow += 200;
        }
        recordSymmetricSample(trueNow, skew, 180, 8_000);
        trueNow += 200;
        for (let i = 0; i < 3; i += 1) {
            recordSymmetricSample(trueNow, skew, 140);
            trueNow += 200;
        }

        const localNow = trueNow + skew;
        const errorMs = Math.abs(getSyncedNowMs(localNow) - trueNow);
        expect(getSyncDiagnostics().sampleCount).toBe(13);
        expect(errorMs).toBeLessThanOrEqual(LW4_TARGET_MS);
        expect(Math.abs(getOffsetMs() + skew)).toBeLessThanOrEqual(LW4_TARGET_MS);
    });
});
