import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordedEvents, resetRecordedEvents, track } from './analytics';

describe('analytics', () => {
    afterEach(() => {
        resetRecordedEvents();
        vi.unstubAllGlobals();
    });

    it('records allowed events without network when the flag is off', () => {
        const fetchSpy = vi.fn();
        vi.stubGlobal('fetch', fetchSpy);
        track('landing_view');
        track('fakedoor_click', { plan: 'ai_pt' });
        expect(recordedEvents().map((row) => row.event)).toEqual(['landing_view', 'fakedoor_click']);
        expect(recordedEvents()[1].payload).toEqual({ plan: 'ai_pt' });
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});
