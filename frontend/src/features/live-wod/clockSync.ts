/**
 * LW-4 사전 작업. 서버 시각과 클라이언트 시계의 차이를 RTT/2로 보정하고,
 * 최근 샘플의 중앙값으로 오프셋을 유지한다. 백엔드 계약은 바꾸지 않는다.
 */

export interface ClockSampleInput {
    requestSentMs: number;
    responseReceivedMs: number;
    serverNowMs: number;
}

export interface ClockSyncDiagnostics {
    sampleCount: number;
    medianOffsetMs: number;
    halfRttErrorBoundMs: number;
}

interface StoredSample {
    offsetMs: number;
    halfRttMs: number;
}

const MAX_SAMPLES = 16;

const samples: StoredSample[] = [];

function isFiniteNumber(value: number): boolean {
    return typeof value === 'number' && Number.isFinite(value);
}

function median(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) return sorted[mid];
    return (sorted[mid - 1] + sorted[mid]) / 2;
}

/** 유효한 왕복 샘플만 기록한다. 잘못된 값은 무시하고 기존 오프셋을 유지한다. */
export function recordSample(input: ClockSampleInput): void {
    const { requestSentMs, responseReceivedMs, serverNowMs } = input;
    if (![requestSentMs, responseReceivedMs, serverNowMs].every(isFiniteNumber)) return;
    if (responseReceivedMs < requestSentMs) return;

    const rttMs = responseReceivedMs - requestSentMs;
    const midpointMs = requestSentMs + rttMs / 2;
    samples.push({
        offsetMs: serverNowMs - midpointMs,
        halfRttMs: rttMs / 2,
    });
    if (samples.length > MAX_SAMPLES) samples.shift();
}

/** `server_now_ms`가 없으면 샘플을 남기지 않아 오프셋 0ms 폴백을 유지한다. */
export function recordServerNowSample(
    requestSentMs: number,
    responseReceivedMs: number,
    serverNowMs: number | null | undefined,
): void {
    if (typeof serverNowMs !== 'number' || !Number.isFinite(serverNowMs)) return;
    recordSample({ requestSentMs, responseReceivedMs, serverNowMs });
}

export function getOffsetMs(): number {
    if (samples.length === 0) return 0;
    return median(samples.map((sample) => sample.offsetMs));
}

export function getSyncedNowMs(localNowMs: number = Date.now()): number {
    return localNowMs + getOffsetMs();
}

export function getSyncDiagnostics(): ClockSyncDiagnostics {
    return {
        sampleCount: samples.length,
        medianOffsetMs: getOffsetMs(),
        halfRttErrorBoundMs: samples.length === 0 ? 0 : median(samples.map((sample) => sample.halfRttMs)),
    };
}

export function resetClockSync(): void {
    samples.length = 0;
}
