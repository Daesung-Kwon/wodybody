import { useEffect, useState } from 'react';

/** `active`가 true인 동안 `delayMs`가 지나면 true. 로딩 재시도 버튼 노출에 쓴다. */
export function useDelayedFlag(active: boolean, delayMs = 3000): boolean {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!active) {
            setReady(false);
            return;
        }
        const id = window.setTimeout(() => setReady(true), delayMs);
        return () => window.clearTimeout(id);
    }, [active, delayMs]);

    return ready;
}
