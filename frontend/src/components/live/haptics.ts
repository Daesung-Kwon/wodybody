export type HapticKind = 'medium' | 'selection' | 'error';

/** 웹 Vibration API. 없으면 조용히 건너뛴다. */
export function haptic(kind: HapticKind): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (kind === 'medium') navigator.vibrate(20);
    else if (kind === 'selection') navigator.vibrate(10);
    else navigator.vibrate([30, 40, 30]);
}
