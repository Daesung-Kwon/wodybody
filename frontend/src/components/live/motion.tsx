import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from './tokens';

type EscHandler = (event: KeyboardEvent) => void;

const escStack: EscHandler[] = [];
let escBound = false;

function bindEsc(): void {
    if (escBound || typeof window === 'undefined') return;
    escBound = true;
    window.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        escStack[escStack.length - 1]?.(event);
    });
}

function useEscape(active: boolean, handler: EscHandler): void {
    const ref = useRef(handler);
    ref.current = handler;
    useEffect(() => {
        if (!active) return undefined;
        bindEsc();
        const wrapped: EscHandler = (event) => ref.current(event);
        escStack.push(wrapped);
        return () => {
            const index = escStack.indexOf(wrapped);
            if (index >= 0) escStack.splice(index, 1);
        };
    }, [active]);
}

export function useReducedMotion(): boolean {
    const [reduced, setReduced] = useState(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    });

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return undefined;
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const apply = () => setReduced(query.matches);
        apply();
        query.addEventListener?.('change', apply);
        return () => query.removeEventListener?.('change', apply);
    }, []);

    return reduced;
}

/** 화면 진입 페이드를 탭·ESC로 건너뛴다. 동작 줄이기면 CSS가 이미 0ms다. */
export function useRouteEnterSkip(reduced: boolean): void {
    useEffect(() => {
        if (reduced) return undefined;
        const parent = document.querySelector('.live-wod-root')?.closest('.wb-route');
        if (!(parent instanceof HTMLElement)) return undefined;
        let animating = true;
        const skip = () => {
            if (!animating) return;
            animating = false;
            parent.style.animation = 'none';
            parent.style.opacity = '1';
        };
        const timer = window.setTimeout(() => {
            animating = false;
        }, motion.screenEnterMs);
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') skip();
        };
        window.addEventListener('pointerdown', skip, true);
        window.addEventListener('keydown', onKey);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('pointerdown', skip, true);
            window.removeEventListener('keydown', onKey);
        };
    }, [reduced]);
}

export function leaveRoute(reduced: boolean, navigate: () => void): void {
    if (reduced) {
        navigate();
        return;
    }
    const parent = document.querySelector('.live-wod-root')?.closest('.wb-route');
    if (!(parent instanceof HTMLElement)) {
        navigate();
        return;
    }
    parent.style.animation = 'none';
    parent.style.transition = `opacity ${motion.screenExitMs}ms ${motion.easing}`;
    parent.style.opacity = '0';
    let done = false;
    const finish = () => {
        if (done) return;
        done = true;
        window.removeEventListener('pointerdown', skip, true);
        window.removeEventListener('keydown', onKey);
        navigate();
    };
    const skip = () => {
        window.clearTimeout(timer);
        parent.style.transition = 'none';
        parent.style.opacity = '0';
        finish();
    };
    const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') skip();
    };
    const timer = window.setTimeout(finish, motion.screenExitMs);
    window.addEventListener('pointerdown', skip, true);
    window.addEventListener('keydown', onKey);
}

interface FadeProps {
    open: boolean;
    enterMs: number;
    exitMs: number;
    zIndex: number;
    onClose?: () => void;
    children: React.ReactNode;
}

/**
 * 단발 opacity 페이드. 슬라이드·확대·스프링 없음.
 * 전환 중 탭·ESC는 끝 상태로 건너뛴다. 동작 줄이기는 0ms.
 */
export const SkippableFade: React.FC<FadeProps> = ({ open, enterMs, exitMs, zIndex, onClose, children }) => {
    const reduced = useReducedMotion();
    const [present, setPresent] = useState(open);
    const layerRef = useRef<HTMLDivElement>(null);
    const animating = useRef(false);
    const target = useRef<'0' | '1'>('1');
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (open) setPresent(true);
    }, [open]);

    const skip = () => {
        const el = layerRef.current;
        if (!el || !animating.current) return;
        el.style.transition = 'none';
        el.style.opacity = target.current;
        el.dataset.motionMs = '0';
        animating.current = false;
        if (target.current === '0') setPresent(false);
    };

    useLayoutEffect(() => {
        if (!present) return undefined;
        const el = layerRef.current;
        if (!el) return undefined;
        const to: '0' | '1' = open ? '1' : '0';
        target.current = to;
        const ms = reduced ? 0 : (open ? enterMs : exitMs);
        el.dataset.motionMs = String(ms);
        if (ms === 0) {
            el.style.transition = 'none';
            el.style.opacity = to;
            animating.current = false;
            if (!open) setPresent(false);
            return undefined;
        }
        animating.current = true;
        el.style.transition = 'none';
        el.style.opacity = open ? '0' : '1';
        let frame = 0;
        frame = window.requestAnimationFrame(() => {
            el.style.transition = `opacity ${ms}ms ${motion.easing}`;
            el.style.opacity = to;
        });
        const timer = window.setTimeout(() => {
            animating.current = false;
            if (!open) setPresent(false);
        }, ms + 30);
        return () => {
            window.cancelAnimationFrame(frame);
            window.clearTimeout(timer);
        };
    }, [present, open, reduced, enterMs, exitMs]);

    useEscape(present, (event) => {
        if (animating.current) {
            skip();
            event.preventDefault();
            return;
        }
        if (open) onCloseRef.current?.();
    });

    useEffect(() => {
        if (!present) return undefined;
        const onPointer = () => skip();
        window.addEventListener('pointerdown', onPointer, true);
        return () => window.removeEventListener('pointerdown', onPointer, true);
    }, [present]);

    if (!present || typeof document === 'undefined') return null;

    return createPortal(
        <div
            ref={layerRef}
            data-motion-ms={reduced ? '0' : String(open ? enterMs : exitMs)}
            style={{ position: 'fixed', inset: 0, zIndex }}
        >
            {children}
        </div>,
        document.body,
    );
};
