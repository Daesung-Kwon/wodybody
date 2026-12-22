import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    consumeHostKeyFromLocation,
    extractHostKeyFromHash,
    extractHostKeyFromPastedLink,
    persistHostKey,
    queryHasHostKey,
    readStoredHostKey,
} from './hostAuth';

describe('hostAuth', () => {
    beforeEach(() => {
        localStorage.clear();
        window.history.replaceState(null, '', '/host/rooms/k7m2pq9x');
    });

    afterEach(() => {
        localStorage.clear();
    });

    it('reads host_key only from the hash fragment', () => {
        expect(extractHostKeyFromHash('#host_key=secret-token')).toBe('secret-token');
        expect(extractHostKeyFromHash('')).toBeNull();
        expect(queryHasHostKey('?host_key=leaked')).toBe(true);
        expect(queryHasHostKey('?date=2026-12-22')).toBe(false);
    });

    it('persists hash host_key and strips it from the address bar', () => {
        window.history.replaceState(null, '', '/host/rooms/k7m2pq9x#host_key=from-hash');
        const result = consumeHostKeyFromLocation('k7m2pq9x');
        expect(result.queryRejected).toBe(false);
        expect(result.token).toBe('from-hash');
        expect(readStoredHostKey('k7m2pq9x')).toBe('from-hash');
        expect(window.location.hash).toBe('');
    });

    it('rejects query-string host_key and does not store that value', () => {
        persistHostKey('k7m2pq9x', 'stored-token');
        window.history.replaceState(null, '', '/host/rooms/k7m2pq9x?host_key=leaked-token');
        const result = consumeHostKeyFromLocation('k7m2pq9x');
        expect(result.queryRejected).toBe(true);
        expect(result.token).toBe('stored-token');
        expect(readStoredHostKey('k7m2pq9x')).toBe('stored-token');
        expect(localStorage.getItem('wb_host_key:k7m2pq9x')).not.toBe('leaked-token');
        expect(window.location.search).not.toContain('host_key');
    });

    it('refuses a pasted manage link that puts host_key in the query string', () => {
        expect(extractHostKeyFromPastedLink('https://www.wodybody.com/host/rooms/k7m2pq9x?host_key=leaked')).toBeNull();
        expect(
            extractHostKeyFromPastedLink('https://www.wodybody.com/host/rooms/k7m2pq9x#host_key=ok-token'),
        ).toBe('ok-token');
    });
});
