import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { getMovement } from '../../lib/catalog';
import type { CatalogMovement } from '../../lib/catalogTypes';
import { TODAY_COPY } from '../../lib/todayCopy';
import MovementSheet from './MovementSheet';

type MatchMediaController = {
    setMatches: (matches: boolean) => void;
};

function installMatchMedia(initialMatches: boolean): MatchMediaController {
    let matches = initialMatches;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const media = {
        get matches() {
            return matches;
        },
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
            listeners.add(listener);
        },
        removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
            listeners.delete(listener);
        },
        addListener: (listener: (event: MediaQueryListEvent) => void) => {
            listeners.add(listener);
        },
        removeListener: (listener: (event: MediaQueryListEvent) => void) => {
            listeners.delete(listener);
        },
        dispatchEvent: () => true,
        onchange: null,
    };
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: (query: string) => {
            if (query.includes('prefers-reduced-motion')) return media;
            return { ...media, matches: false, media: query };
        },
    });
    return {
        setMatches(next: boolean) {
            matches = next;
            const event = { matches: next } as MediaQueryListEvent;
            listeners.forEach((listener) => listener(event));
        },
    };
}

function renderSheet(movement: CatalogMovement) {
    render(
        <ThemeProvider>
            <MovementSheet
                movement={movement}
                lang="ko"
                copy={TODAY_COPY.ko}
                windowClass="compact"
                onClose={() => undefined}
                onSwap={() => undefined}
                currentMovementIds={[movement.id]}
            />
        </ThemeProvider>,
    );
}

describe('MovementSheet 3D guide', () => {
    beforeEach(() => {
        localStorage.clear();
        installMatchMedia(false);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders a looping muted video and poster for a covered movement ID', () => {
        const plank = getMovement('plank');
        expect(plank).toBeTruthy();
        renderSheet(plank!);

        const video = document.querySelector('video');
        expect(video).toBeTruthy();
        expect(video).toHaveAttribute('poster', '/videos/movements/plank-poster.webp');
        expect(video).toHaveAttribute('preload', 'metadata');
        expect(video).toHaveProperty('autoplay', true);
        expect(video).toHaveProperty('muted', true);
        expect(video).toHaveProperty('loop', true);
        expect(video).toHaveProperty('playsInline', true);
        expect(video?.querySelector('source')).toHaveAttribute('src', '/videos/movements/plank.mp4');
        expect(video?.querySelector('source')).toHaveAttribute('type', 'video/mp4');
        expect(screen.queryByTestId('movement-svg-guide')).not.toBeInTheDocument();
        expect(screen.getByTestId('movement-video-stage')).toBeInTheDocument();
    });

    it('maps a catalog alias onto the canonical 3D clip', () => {
        const squat = getMovement('air-squat');
        expect(squat).toBeTruthy();
        renderSheet(squat!);
        expect(document.querySelector('video')).toHaveAttribute('poster', '/videos/movements/squat-poster.webp');
        expect(document.querySelector('source')).toHaveAttribute('src', '/videos/movements/squat.mp4');
    });

    it('falls back to the 2-cut SVG guide when prefers-reduced-motion is reduce', () => {
        installMatchMedia(true);
        const plank = getMovement('plank');
        renderSheet(plank!);

        expect(document.querySelector('video')).toBeNull();
        expect(screen.getByTestId('movement-svg-guide')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: '시작' })).toBeInTheDocument();
        expect(screen.getByRole('img', { name: '끝' })).toBeInTheDocument();
    });

    it('falls back to the 2-cut SVG guide after a video load error', () => {
        const plank = getMovement('plank');
        renderSheet(plank!);
        const video = document.querySelector('video');
        expect(video).toBeTruthy();
        fireEvent.error(video!);
        expect(document.querySelector('video')).toBeNull();
        expect(screen.getByTestId('movement-svg-guide')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: '시작' })).toBeInTheDocument();
    });

    it('falls back to the 2-cut SVG guide for a movement ID outside the 24-video set', () => {
        const plank = getMovement('plank');
        const uncovered: CatalogMovement = {
            ...plank!,
            id: 'custom-move',
            svgId: 'custom-move',
        };
        renderSheet(uncovered);

        expect(document.querySelector('video')).toBeNull();
        expect(screen.getByTestId('movement-svg-guide')).toBeInTheDocument();
    });
});
