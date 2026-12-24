import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const FEATURE_DIR = dirname(fileURLToPath(import.meta.url));
const ALLOWED_WEIGHTS = new Set([400, 600, 700]);
const FORBIDDEN_MARKS = ['\u00B7', '\u2192', '\u2197'] as const;
const SOURCE_EXT = /\.(ts|tsx|css)$/;
const TEST_FILE = /\.test\.(ts|tsx)$/;

function listSourceFiles(): string[] {
    return readdirSync(FEATURE_DIR)
        .filter((name) => SOURCE_EXT.test(name) && !TEST_FILE.test(name))
        .map((name) => join(FEATURE_DIR, name))
        .sort();
}

function stripComments(source: string, cssOnly: boolean): string {
    let out = '';
    let i = 0;
    type State = 'code' | 'line' | 'block' | 'sq' | 'dq' | 'tmpl';
    let state: State = 'code';

    while (i < source.length) {
        const c = source[i];
        const n = source[i + 1];

        if (state === 'code') {
            if (!cssOnly && c === '/' && n === '/') {
                state = 'line';
                i += 2;
                continue;
            }
            if (c === '/' && n === '*') {
                state = 'block';
                i += 2;
                continue;
            }
            if (!cssOnly && c === "'") {
                state = 'sq';
                out += c;
                i += 1;
                continue;
            }
            if (!cssOnly && c === '"') {
                state = 'dq';
                out += c;
                i += 1;
                continue;
            }
            if (!cssOnly && c === '`') {
                state = 'tmpl';
                out += c;
                i += 1;
                continue;
            }
            out += c;
            i += 1;
            continue;
        }

        if (state === 'line') {
            if (c === '\n') {
                state = 'code';
                out += c;
            }
            i += 1;
            continue;
        }

        if (state === 'block') {
            if (c === '*' && n === '/') {
                state = 'code';
                i += 2;
                continue;
            }
            if (c === '\n') out += c;
            i += 1;
            continue;
        }

        out += c;
        if (c === '\\') {
            if (n != null) out += n;
            i += 2;
            continue;
        }
        if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"') || (state === 'tmpl' && c === '`')) {
            state = 'code';
        }
        i += 1;
    }

    return out;
}

function numericWeights(value: string): number[] {
    return Array.from(value.matchAll(/\b\d+\b/g), (match) => Number(match[0]));
}

describe('Live WOD 2-Strike design guard', () => {
    const files = listSourceFiles();

    it('scans every non-test source file in the Live WOD feature folder', () => {
        expect(files.length).toBeGreaterThan(0);
        expect(files.some((file) => file.endsWith('HostAttendancePage.tsx'))).toBe(true);
    });

    it('rejects middle dots and arrows in UI copy and string literals', () => {
        const violations: string[] = [];
        for (const file of files) {
            const stripped = stripComments(readFileSync(file, 'utf8'), file.endsWith('.css'));
            for (const mark of FORBIDDEN_MARKS) {
                if (stripped.includes(mark)) violations.push(`${file}: ${mark}`);
            }
        }
        expect(violations).toEqual([]);
    });

    it('allows only fontWeight 400, 600, or 700', () => {
        const violations: string[] = [];
        const pattern = /(?:fontWeight|font-weight)\s*[:=]\s*([^;,\n}]+)/g;
        for (const file of files) {
            const stripped = stripComments(readFileSync(file, 'utf8'), file.endsWith('.css'));
            for (const match of stripped.matchAll(pattern)) {
                for (const weight of numericWeights(match[1])) {
                    if (!ALLOWED_WEIGHTS.has(weight)) {
                        violations.push(`${file}: ${match[0].trim()}`);
                    }
                }
            }
        }
        expect(violations).toEqual([]);
    });

    it('forbids backdrop-filter anywhere in Live WOD sources', () => {
        const violations: string[] = [];
        for (const file of files) {
            const stripped = stripComments(readFileSync(file, 'utf8'), file.endsWith('.css'));
            if (/backdropFilter|backdrop-filter/.test(stripped)) violations.push(file);
        }
        expect(violations).toEqual([]);
    });
});
