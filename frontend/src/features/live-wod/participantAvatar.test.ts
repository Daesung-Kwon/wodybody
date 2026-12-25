import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
    AVATAR_COLORS,
    AVATAR_SHAPES,
    CLOUD_PATH,
    DONE_EXPRESSIONS,
    GRID_TILE_CAP,
    LIVE_EXPRESSIONS,
    WAITING_EXPRESSIONS,
    assignParticipantAvatars,
    avatarGridMetrics,
    comboFromHash,
    expressionFor,
    expressionSalt,
    faceLayout,
    faceStateFor,
    fnv1a32,
    pinCurrentUserFirst,
    shouldShowMemberScrollHint,
    sliceParticipantGrid,
    todayCompletionCounts,
    type AvatarFaceState,
    type AvatarParticipantInput,
} from './participantAvatar';
import {
    PARTICIPANT_AVATAR_COPY,
    formatLiveCount,
    overflowLabel,
    todayCompletedLabel,
} from './participantAvatarCopy';

const DIR = dirname(fileURLToPath(import.meta.url));
const FORBIDDEN = ['\u00B7', '\u2192', '\u2197'] as const;
const SOURCE_FILES = ['participantAvatar.ts', 'participantAvatarCopy.ts', 'ParticipantAvatarGrid.tsx'];

function person(nickname: string, extra: Partial<AvatarParticipantInput> = {}): AvatarParticipantInput {
    return { nickname, completed: false, ...extra };
}

describe('participantAvatar mapping', () => {
    it('exposes 12 flat colors and 8 shapes', () => {
        expect(AVATAR_COLORS).toHaveLength(12);
        expect(AVATAR_SHAPES).toHaveLength(8);
        expect(new Set(AVATAR_COLORS).size).toBe(12);
        expect(AVATAR_SHAPES).toEqual([
            'circle',
            'squircle',
            'capsule',
            'diamond',
            'hexagon',
            'cloud',
            'dome',
            'octagon',
        ]);
    });

    it('maps participant_id first and falls back to nickname with FNV-1a', () => {
        const withId = assignParticipantAvatars([person('하늘', { participant_id: 41 })]);
        const nickOnly = assignParticipantAvatars([person('하늘')]);
        expect(withId[0].identity).toBe('id:41');
        expect(nickOnly[0].identity).toBe('nick:하늘');
        expect(withId[0].hash).toBe(fnv1a32('id:41'));
        expect(nickOnly[0].hash).toBe(fnv1a32('nick:하늘'));
        expect(AVATAR_SHAPES).toContain(withId[0].shape);
        expect(AVATAR_COLORS).toContain(withId[0].color);
        expect(comboFromHash(withId[0].hash).shape).toBe(withId[0].shape);
    });

    it('keeps the same avatar across repeated polling snapshots', () => {
        const first = [
            person('하늘', { participant_id: 41 }),
            person('바다', { participant_id: 42 }),
            person('솔', { participant_id: 43 }),
        ];
        const polled = [...first].reverse();
        const a = assignParticipantAvatars(first);
        const b = assignParticipantAvatars(polled);
        for (const item of a) {
            const again = b.find((row) => row.identity === item.identity);
            expect(again?.shape).toBe(item.shape);
            expect(again?.color).toBe(item.color);
            expect(again?.comboIndex).toBe(item.comboIndex);
        }
    });

    it('linear-probes colliding combos while keeping hash order', () => {
        const seen = new Map<number, number>();
        let left: AvatarParticipantInput | null = null;
        let right: AvatarParticipantInput | null = null;
        for (let i = 0; i < 400 && !left; i += 1) {
            const id = i + 1;
            const candidate = person(`멤버${id}`, { participant_id: id });
            const combo = comboFromHash(fnv1a32(`id:${id}`)).comboIndex;
            const previous = seen.get(combo);
            if (previous) {
                left = person(`멤버${previous}`, { participant_id: previous });
                right = candidate;
            } else {
                seen.set(combo, id);
            }
        }
        expect(left).toBeTruthy();
        expect(right).toBeTruthy();
        const assigned = assignParticipantAvatars([left!, right!]);
        const keys = assigned.map((item) => `${item.shape}:${item.color}`);
        expect(new Set(keys).size).toBe(2);

        const crowd = Array.from({ length: 24 }, (_, index) => person(`고유${index}`, { participant_id: 100 + index }));
        const crowded = assignParticipantAvatars(crowd);
        expect(new Set(crowded.map((item) => item.comboIndex)).size).toBe(24);
    });

    it('pins the current user to slot 1', () => {
        const assigned = pinCurrentUserFirst(
            assignParticipantAvatars(
                [person('바다', { participant_id: 2 }), person('하늘', { participant_id: 1 }), person('솔', { participant_id: 3 })],
                { nickname: '하늘', participantId: 1 },
            ),
        );
        expect(assigned[0].isMe).toBe(true);
        expect(assigned[0].participant.nickname).toBe('하늘');
        expect(assigned.slice(1).every((item) => !item.isMe)).toBe(true);
    });

    it('caps the grid at 18 tiles with a +N overflow toggle model', () => {
        const people = Array.from({ length: 21 }, (_, index) => person(`멤버${index + 1}`, { participant_id: index + 1 }));
        const ordered = pinCurrentUserFirst(assignParticipantAvatars(people, { nickname: '멤버5', participantId: 5 }));
        const collapsed = sliceParticipantGrid(ordered, false);
        expect(collapsed.showOverflowTile).toBe(true);
        expect(collapsed.items).toHaveLength(GRID_TILE_CAP - 1);
        expect(collapsed.overflowCount).toBe(4);
        expect(collapsed.items[0].isMe).toBe(true);
        expect(overflowLabel(collapsed.overflowCount)).toBe('+4명');

        const expanded = sliceParticipantGrid(ordered, true);
        expect(expanded.showOverflowTile).toBe(false);
        expect(expanded.items).toHaveLength(21);

        const exact = sliceParticipantGrid(ordered.slice(0, 18), false);
        expect(exact.showOverflowTile).toBe(false);
        expect(exact.items).toHaveLength(18);
    });

    it('uses waiting, live, and done face states and shape-specific layout', () => {
        expect(faceStateFor(false, false)).toBe('waiting');
        expect(faceStateFor(false, true)).toBe('live');
        expect(faceStateFor(true, true)).toBe('done');
        expect(faceLayout('capsule')).toMatchObject({ tall: true, ey: 22.5, dx: 4.8, my: 29.1, sweat: [31.2, 11.8] });
        expect(faceLayout('diamond')).toMatchObject({ ey: 23.5, dx: 5.4, my: 30.1, sweat: [30.6, 13.4] });
        expect(faceLayout('cloud').sweat).toEqual([32.8, 13.2]);
        expect(faceLayout('dome')).toMatchObject({ ey: 27, my: 33.6 });
        expect(faceLayout('circle')).toMatchObject({ ey: 23.5, dx: 6, lx: 18, rx: 30, my: 30.1, sweat: [33.4, 12.4] });
        expect(CLOUD_PATH.startsWith('M')).toBe(true);
        expect(CLOUD_PATH.endsWith('Z')).toBe(true);
        expect(avatarGridMetrics(390, 844)).toEqual({ columns: 5, size: 40, compact: true });
        expect(avatarGridMetrics(375, 553)).toEqual({ columns: 5, size: 32, compact: true });
        expect(avatarGridMetrics(1280, 800)).toEqual({ columns: 4, size: 44, compact: false });
        expect(todayCompletionCounts([person('a', { completed: true }), person('b')])).toEqual({
            completed: 1,
            joined: 2,
        });
        expect(todayCompletedLabel(12, 18)).toBe('오늘 완주 12 / 18명');
        expect(formatLiveCount(1284)).toBe('1,284');
        expect(formatLiveCount(1097)).toBe('1,097');
    });

    it('assigns 16 expressions deterministically with a state-specific salt', () => {
        expect(WAITING_EXPRESSIONS).toEqual(['calm', 'curious', 'chill', 'ready']);
        expect(LIVE_EXPRESSIONS).toEqual(['focused', 'pumped', 'grit', 'wink-go', 'huff', 'steady']);
        expect(DONE_EXPRESSIONS).toEqual(['joy', 'beam', 'wink-yay', 'sparkle', 'relieved', 'proud']);

        const key = 'id:41';
        expect(expressionSalt('live', key)).toBe('expr:live:id:41');
        expect(expressionFor('waiting', key)).toBe(expressionFor('waiting', key));
        expect(expressionFor('live', key)).toBe(LIVE_EXPRESSIONS[fnv1a32('expr:live:id:41') % LIVE_EXPRESSIONS.length]);
        expect(expressionFor('done', key)).toBe(DONE_EXPRESSIONS[fnv1a32('expr:done:id:41') % DONE_EXPRESSIONS.length]);

        const waiting = new Set<string>();
        const live = new Set<string>();
        const done = new Set<string>();
        for (let i = 1; i <= 80; i += 1) {
            const identity = `id:${i}`;
            waiting.add(expressionFor('waiting', identity));
            live.add(expressionFor('live', identity));
            done.add(expressionFor('done', identity));
            expect(WAITING_EXPRESSIONS).toContain(expressionFor('waiting', identity));
            expect(LIVE_EXPRESSIONS).toContain(expressionFor('live', identity));
            expect(DONE_EXPRESSIONS).toContain(expressionFor('done', identity));
        }
        expect(waiting.size).toBe(4);
        expect(live.size).toBe(6);
        expect(done.size).toBe(6);

        const first = assignParticipantAvatars([
            person('하늘', { participant_id: 41 }),
            person('바다', { participant_id: 42 }),
        ]);
        const polled = assignParticipantAvatars([
            person('바다', { participant_id: 42 }),
            person('하늘', { participant_id: 41 }),
        ]);
        for (const item of first) {
            const again = polled.find((row) => row.identity === item.identity);
            const states: AvatarFaceState[] = ['waiting', 'live', 'done'];
            for (const state of states) {
                expect(expressionFor(state, item.identity)).toBe(expressionFor(state, again!.identity));
            }
        }
    });

    it('shows the mobile hidden-member scroll hint only while more members remain below', () => {
        expect(
            shouldShowMemberScrollHint({ width: 390, scrollHeight: 240, clientHeight: 120, scrollTop: 0 }),
        ).toBe(true);
        expect(
            shouldShowMemberScrollHint({ width: 375, scrollHeight: 240, clientHeight: 120, scrollTop: 120 }),
        ).toBe(false);
        expect(
            shouldShowMemberScrollHint({ width: 390, scrollHeight: 120, clientHeight: 120, scrollTop: 0 }),
        ).toBe(false);
        expect(
            shouldShowMemberScrollHint({ width: 1280, scrollHeight: 480, clientHeight: 240, scrollTop: 0 }),
        ).toBe(false);
    });

    it('keeps avatar UI copy and source free of forbidden marks and illegal weights', () => {
        for (const value of Object.values(PARTICIPANT_AVATAR_COPY)) {
            for (const mark of FORBIDDEN) expect(value.includes(mark)).toBe(false);
        }
        expect(overflowLabel(3).includes('\u00B7')).toBe(false);
        expect(PARTICIPANT_AVATAR_COPY.scrollForMore.includes('\u00B7')).toBe(false);
        expect(formatLiveCount(1284).includes('\u00B7')).toBe(false);
        for (const file of SOURCE_FILES) {
            const source = readFileSync(join(DIR, file), 'utf8');
            for (const mark of FORBIDDEN) expect(source.includes(mark)).toBe(false);
            expect(source).not.toMatch(/backdropFilter|backdrop-filter/);
            expect(source).not.toMatch(/radial-gradient/);
            if (file === 'ParticipantAvatarGrid.tsx') {
                expect(source).toContain('linear-gradient(to bottom, rgba(0,0,0,0), #000000)');
                expect(source.match(/linear-gradient/g)?.length).toBe(1);
            } else {
                expect(source).not.toMatch(/linear-gradient/);
            }
            expect(source).not.toMatch(/boxShadow|box-shadow/);
            const weights = Array.from(source.matchAll(/(?:fontWeight|font-weight)\s*[:=]\s*([^;,\n}]+)/g));
            for (const match of weights) {
                for (const token of match[1].matchAll(/\b\d+\b/g)) {
                    expect([400, 600, 700]).toContain(Number(token[0]));
                }
            }
        }
    });
});
