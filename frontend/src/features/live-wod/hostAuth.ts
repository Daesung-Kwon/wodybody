/** 방장 키는 URL 프래그먼트(#host_key)만 읽고, 쿼리스트링은 거부한다. */

export const HOST_KEY_STORAGE_PREFIX = 'wb_host_key:';

export function hostKeyStorageKey(code: string): string {
    return `${HOST_KEY_STORAGE_PREFIX}${code.trim().toLowerCase()}`;
}

export function extractHostKeyFromHash(hash: string): string | null {
    const raw = hash.startsWith('#') ? hash.slice(1) : hash;
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const key = (params.get('host_key') ?? '').trim();
    return key || null;
}

export function queryHasHostKey(search: string): boolean {
    const raw = search.startsWith('?') ? search.slice(1) : search;
    if (!raw) return false;
    return new URLSearchParams(raw).has('host_key');
}

export function persistHostKey(code: string, token: string): void {
    const value = token.trim();
    if (!code.trim() || !value) return;
    try {
        localStorage.setItem(hostKeyStorageKey(code), value);
    } catch {
        /* ignore quota */
    }
}

export function readStoredHostKey(code: string): string | null {
    try {
        const raw = localStorage.getItem(hostKeyStorageKey(code));
        return raw && raw.trim() ? raw.trim() : null;
    } catch {
        return null;
    }
}

export interface ConsumeHostKeyResult {
    token: string | null;
    queryRejected: boolean;
}

/**
 * 로드 직후 hash 의 host_key 를 localStorage 로 옮기고 주소창에서 지운다.
 * 쿼리스트링 host_key 는 저장하지 않고 거부한다.
 */
export function consumeHostKeyFromLocation(
    code: string,
    locationLike: Pick<Location, 'hash' | 'search' | 'pathname'> = window.location,
    historyLike: Pick<History, 'replaceState'> = window.history,
): ConsumeHostKeyResult {
    if (queryHasHostKey(locationLike.search)) {
        const params = new URLSearchParams(
            locationLike.search.startsWith('?') ? locationLike.search.slice(1) : locationLike.search,
        );
        params.delete('host_key');
        const nextSearch = params.toString();
        try {
            historyLike.replaceState(
                null,
                '',
                `${locationLike.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
            );
        } catch {
            /* ignore */
        }
        return { token: readStoredHostKey(code), queryRejected: true };
    }
    const fromHash = extractHostKeyFromHash(locationLike.hash);
    if (fromHash) {
        persistHostKey(code, fromHash);
        const next = `${locationLike.pathname}${locationLike.search}`;
        try {
            historyLike.replaceState(null, '', next);
        } catch {
            /* ignore */
        }
        return { token: fromHash, queryRejected: false };
    }
    return { token: readStoredHostKey(code), queryRejected: false };
}

export function extractHostKeyFromPastedLink(raw: string): string | null {
    const text = raw.trim();
    if (!text) return null;
    try {
        const url = new URL(text, window.location.origin);
        if (queryHasHostKey(url.search)) return null;
        return extractHostKeyFromHash(url.hash);
    } catch {
        if (text.includes('host_key=')) {
            const hashIndex = text.indexOf('#');
            if (hashIndex >= 0) return extractHostKeyFromHash(text.slice(hashIndex));
        }
        return text;
    }
}

export function inviteUrlFor(code: string, origin: string = window.location.origin): string {
    return `${origin.replace(/\/$/, '')}/r/${code.trim().toLowerCase()}`;
}

export function hostManageUrlFor(
    code: string,
    token: string,
    origin: string = window.location.origin,
): string {
    return `${origin.replace(/\/$/, '')}/host/rooms/${code.trim().toLowerCase()}#host_key=${encodeURIComponent(token)}`;
}
