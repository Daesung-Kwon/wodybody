import { useEffect, useState } from 'react';
import { windowClassFromWidth, type WindowClass } from '../lib/windowClass';

function readWidth(): number {
    if (typeof window === 'undefined') return 390;
    return window.innerWidth;
}

export function useWindowClass(): WindowClass {
    const [width, setWidth] = useState(readWidth);

    useEffect(() => {
        const onResize = () => setWidth(readWidth());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    return windowClassFromWidth(width);
}
