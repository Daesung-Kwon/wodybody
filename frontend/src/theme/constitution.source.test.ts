import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWED_WEIGHTS = new Set([400, 600, 700]);
const SOURCE_EXT = /\.(ts|tsx|css)$/;
const TEST_FILE = /\.test\.(ts|tsx)$/;

function walk(dir: string, files: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) {
            walk(full, files);
            continue;
        }
        if (SOURCE_EXT.test(name) && !TEST_FILE.test(name)) files.push(full);
    }
    return files;
}

function stripComments(source: string): string {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function rel(file: string): string {
    return relative(SRC_ROOT, file).replace(/\\/g, '/');
}

function collectFontWeightViolations(file: string, source: string): string[] {
    const hits: string[] = [];
    const lines = source.split('\n');
    lines.forEach((line, index) => {
        const loc = `${rel(file)}:${index + 1}`;
        if (/fontWeight\s*[:=]\s*\{?\s*['"]?(bold|medium|light|normal)['"]?/.test(line)) {
            hits.push(`${loc} named weight: ${line.trim()}`);
        }
        const assigned = line.match(/fontWeight\s*[:=]\s*\{?\s*['"]?(\d{3})['"]?/);
        if (assigned && !ALLOWED_WEIGHTS.has(Number(assigned[1]))) {
            hits.push(`${loc} fontWeight ${assigned[1]}`);
        }
        if (/fontWeight\s*:/.test(line)) {
            for (const match of line.matchAll(/\b(300|500|550|650|800|900)\b/g)) {
                hits.push(`${loc} non-standard weight ${match[1]}`);
            }
        }
        if (/fontWeight\s*:\s*\{/.test(line) || /^\s*(light|medium|extrabold)\s*:/.test(line)) {
            const token = line.match(/^\s*(light|medium|semibold|bold|extrabold|normal)\s*:\s*(\d{3})/);
            if (token && !ALLOWED_WEIGHTS.has(Number(token[2]))) {
                hits.push(`${loc} token ${token[1]}=${token[2]}`);
            }
        }
    });
    return hits;
}

function collectBlurViolations(file: string, source: string): string[] {
    const hits: string[] = [];
    const lines = source.split('\n');
    lines.forEach((line, index) => {
        if (!/backdropFilter|backdrop-filter|webkitBackdropFilter/.test(line)) return;
        if (/backdropFilter\s*:\s*['"]none['"]/.test(line) || /backdrop-filter\s*:\s*none/.test(line)) return;
        hits.push(`${rel(file)}:${index + 1} ${line.trim()}`);
    });
    return hits;
}

function collectDecorViolations(file: string, source: string): string[] {
    const hits: string[] = [];
    const lines = source.split('\n');
    lines.forEach((line, index) => {
        if (/[·→↗]/.test(line)) {
            hits.push(`${rel(file)}:${index + 1} ${line.trim()}`);
        }
    });
    return hits;
}

describe('constitution v1.4 source scan', () => {
    const files = walk(SRC_ROOT);

    it('scans production frontend/src files', () => {
        expect(files.length).toBeGreaterThan(20);
    });

    it('forbids fontWeight values outside 400/600/700', () => {
        const violations = files.flatMap((file) => collectFontWeightViolations(file, stripComments(readFileSync(file, 'utf8'))));
        expect(violations, violations.join('\n')).toEqual([]);
    });

    it('forbids backdrop-filter blur', () => {
        const violations = files.flatMap((file) => collectBlurViolations(file, stripComments(readFileSync(file, 'utf8'))));
        expect(violations, violations.join('\n')).toEqual([]);
    });

    it('forbids decorative · → ↗ in UI source strings', () => {
        const violations = files.flatMap((file) => collectDecorViolations(file, stripComments(readFileSync(file, 'utf8'))));
        expect(violations, violations.join('\n')).toEqual([]);
    });
});
