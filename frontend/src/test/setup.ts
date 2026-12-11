import '@testing-library/jest-dom/vitest';

// jsdom has no ResizeObserver; @vepando/liquid-glass-react measures the glass with it.
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
}
