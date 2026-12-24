#!/usr/bin/env node
/**
 * CD-1 헌법 v1.4 기계적 강제.
 * frontend/src 운영 소스에서 규정 외 fontWeight, backdrop blur, 장식 기호를 찾으면 종료 코드 1.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const ALLOWED_WEIGHTS = new Set([400, 600, 700]);
const SOURCE_EXT = /\.(ts|tsx|css)$/;
const TEST_FILE = /\.test\.(ts|tsx)$/;

function walk(dir, files = []) {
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

function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function rel(file) {
    return relative(SRC_ROOT, file).replaceAll('\\', '/');
}

function collectFontWeightViolations(file, source) {
    const hits = [];
    source.split('\n').forEach((line, index) => {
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
        const token = line.match(/^\s*(light|medium|semibold|bold|extrabold|normal)\s*:\s*(\d{3})/);
        if (token && !ALLOWED_WEIGHTS.has(Number(token[2]))) {
            hits.push(`${loc} token ${token[1]}=${token[2]}`);
        }
    });
    return hits;
}

function collectBlurViolations(file, source) {
    const hits = [];
    source.split('\n').forEach((line, index) => {
        if (!/backdropFilter|backdrop-filter|webkitBackdropFilter/.test(line)) return;
        if (/backdropFilter\s*:\s*['"]none['"]/.test(line) || /backdrop-filter\s*:\s*none/.test(line)) return;
        hits.push(`${rel(file)}:${index + 1} ${line.trim()}`);
    });
    return hits;
}

function collectDecorViolations(file, source) {
    const hits = [];
    source.split('\n').forEach((line, index) => {
        if (/[·→↗]/.test(line)) hits.push(`${rel(file)}:${index + 1} ${line.trim()}`);
    });
    return hits;
}

const files = walk(SRC_ROOT);
const stripped = files.map((file) => [file, stripComments(readFileSync(file, 'utf8'))]);
const weights = stripped.flatMap(([file, source]) => collectFontWeightViolations(file, source));
const blur = stripped.flatMap(([file, source]) => collectBlurViolations(file, source));
const decor = stripped.flatMap(([file, source]) => collectDecorViolations(file, source));

if (weights.length || blur.length || decor.length) {
    if (weights.length) {
        console.error('Non-standard fontWeight:\n' + weights.join('\n'));
    }
    if (blur.length) {
        console.error('Backdrop blur:\n' + blur.join('\n'));
    }
    if (decor.length) {
        console.error('Decorative UI symbols:\n' + decor.join('\n'));
    }
    process.exit(1);
}

console.log(`constitution scan ok (${files.length} files)`);
