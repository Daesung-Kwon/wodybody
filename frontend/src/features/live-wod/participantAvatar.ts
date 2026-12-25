/**
 * /r/:code 참여자 아바타. 디자인 헌법 v1.4.2 그리드 한정 예외.
 * 플랫 토큰과 인라인 SVG만 사용한다. 모바일 스크롤 힌트에만 하단 페이드를 허용한다.
 */

export const AVATAR_COLORS = [
    '#FF6B6B',
    '#FFB088',
    '#FF9F43',
    '#FFC93C',
    '#A3E635',
    '#2DD4BF',
    '#22D3EE',
    '#60A5FA',
    '#818CF8',
    '#C084FC',
    '#F472B6',
    '#FB7185',
] as const;

export const AVATAR_SHAPES = [
    'circle',
    'squircle',
    'capsule',
    'diamond',
    'hexagon',
    'cloud',
    'dome',
    'octagon',
] as const;

export const AVATAR_INK = '#0F1419';
export const AVATAR_HIGHLIGHT = '#F5F5F7';
export const AVATAR_DONE_BADGE = '#4ADE80';
export const AVATAR_DONE_RING = '#1C1C1E';
export const AVATAR_ME_RING = '#F5F5F7';
export const AVATAR_COMBO_COUNT = AVATAR_SHAPES.length * AVATAR_COLORS.length;
export const GRID_TILE_CAP = 18;
export const GRID_VISIBLE_WHEN_OVERFLOW = GRID_TILE_CAP - 1;

export const CLOUD_CENTER = { x: 24, y: 24 } as const;
export const CLOUD_R = 15.5;
export const CLOUD_SCALLOP_R = 6.2;
export const CLOUD_SCALLOP_N = 8;

export const WAITING_EXPRESSIONS = ['calm', 'curious', 'chill', 'ready'] as const;
export const LIVE_EXPRESSIONS = ['focused', 'pumped', 'grit', 'wink-go', 'huff', 'steady'] as const;
export const DONE_EXPRESSIONS = ['joy', 'beam', 'wink-yay', 'sparkle', 'relieved', 'proud'] as const;

export const EXPRESSIONS_BY_STATE = {
    waiting: WAITING_EXPRESSIONS,
    live: LIVE_EXPRESSIONS,
    done: DONE_EXPRESSIONS,
} as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];
export type AvatarShape = (typeof AVATAR_SHAPES)[number];
export type AvatarFaceState = 'waiting' | 'live' | 'done';
export type WaitingExpression = (typeof WAITING_EXPRESSIONS)[number];
export type LiveExpression = (typeof LIVE_EXPRESSIONS)[number];
export type DoneExpression = (typeof DONE_EXPRESSIONS)[number];
export type AvatarExpression = WaitingExpression | LiveExpression | DoneExpression;

export interface AvatarParticipantInput {
    nickname: string;
    completed: boolean;
    participant_id?: number | string | null;
    track?: string;
}

export interface AssignedParticipantAvatar<T extends AvatarParticipantInput = AvatarParticipantInput> {
    participant: T;
    identity: string;
    hash: number;
    shape: AvatarShape;
    color: AvatarColor;
    comboIndex: number;
    isMe: boolean;
}

export interface FaceLayout {
    tall: boolean;
    ey: number;
    dx: number;
    lx: number;
    rx: number;
    my: number;
    sweat: readonly [number, number];
}

export interface GridSlice<T> {
    items: T[];
    overflowCount: number;
    showOverflowTile: boolean;
    expanded: boolean;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

const SWEAT_BY_SHAPE: Partial<Record<AvatarShape, readonly [number, number]>> = {
    capsule: [31.2, 11.8],
    diamond: [30.6, 13.4],
    cloud: [32.8, 13.2],
};

export function fnv1a32(input: string): number {
    let hash = FNV_OFFSET;
    const bytes = new TextEncoder().encode(input);
    for (const byte of bytes) {
        hash ^= byte;
        hash = Math.imul(hash, FNV_PRIME) >>> 0;
    }
    return hash >>> 0;
}

export function participantIdentity(participant: AvatarParticipantInput): string {
    const id = participant.participant_id;
    if (typeof id === 'number' && Number.isFinite(id)) return `id:${Math.trunc(id)}`;
    if (typeof id === 'string' && id.trim()) return `id:${id.trim()}`;
    return `nick:${participant.nickname}`;
}

export function comboFromHash(hash: number): { shape: AvatarShape; color: AvatarColor; comboIndex: number } {
    const comboIndex = hash % AVATAR_COMBO_COUNT;
    return {
        comboIndex,
        shape: AVATAR_SHAPES[comboIndex % AVATAR_SHAPES.length],
        color: AVATAR_COLORS[Math.floor(comboIndex / AVATAR_SHAPES.length)],
    };
}

export function shapeColorFromCombo(comboIndex: number): { shape: AvatarShape; color: AvatarColor } {
    const normalized = ((comboIndex % AVATAR_COMBO_COUNT) + AVATAR_COMBO_COUNT) % AVATAR_COMBO_COUNT;
    return {
        shape: AVATAR_SHAPES[normalized % AVATAR_SHAPES.length],
        color: AVATAR_COLORS[Math.floor(normalized / AVATAR_SHAPES.length)],
    };
}

function compareAssignmentOrder(
    a: { hash: number; identity: string },
    b: { hash: number; identity: string },
): number {
    if (a.hash !== b.hash) return a.hash - b.hash;
    return a.identity < b.identity ? -1 : a.identity > b.identity ? 1 : 0;
}

/**
 * 같은 방 목록에서 (shape, color) 겹침을 해시 순 선형 탐사로 줄인다.
 * 폴링으로 배열 순서가 바뀌어도 동일 identity 는 같은 조합을 유지한다.
 */
export function assignParticipantAvatars<T extends AvatarParticipantInput>(
    participants: readonly T[],
    me?: { nickname?: string | null; participantId?: number | string | null },
): AssignedParticipantAvatar<T>[] {
    const prepared = participants.map((participant) => {
        const identity = participantIdentity(participant);
        const hash = fnv1a32(identity);
        return { participant, identity, hash, preferred: comboFromHash(hash).comboIndex };
    });

    const probing = [...prepared].sort(compareAssignmentOrder);
    const used = new Set<number>();
    const comboByIdentity = new Map<string, number>();

    for (const item of probing) {
        let combo = item.preferred;
        for (let step = 0; step < AVATAR_COMBO_COUNT; step += 1) {
            const candidate = (item.preferred + step) % AVATAR_COMBO_COUNT;
            if (!used.has(candidate)) {
                combo = candidate;
                break;
            }
        }
        used.add(combo);
        comboByIdentity.set(item.identity, combo);
    }

    const meNick = me?.nickname?.trim() ?? '';
    const meId = me?.participantId;

    return prepared.map((item) => {
        const comboIndex = comboByIdentity.get(item.identity) ?? item.preferred;
        const look = shapeColorFromCombo(comboIndex);
        return {
            participant: item.participant,
            identity: item.identity,
            hash: item.hash,
            shape: look.shape,
            color: look.color,
            comboIndex,
            isMe: isCurrentParticipant(item.participant, meNick, meId),
        };
    });
}

export function isCurrentParticipant(
    participant: AvatarParticipantInput,
    nickname: string,
    participantId?: number | string | null,
): boolean {
    if (participantId != null && participant.participant_id != null) {
        return String(participant.participant_id) === String(participantId);
    }
    return Boolean(nickname) && participant.nickname === nickname;
}

/** 현재 사용자가 목록에 있으면 항상 1번 슬롯(좌상단)에 둔다. */
export function pinCurrentUserFirst<T extends { isMe: boolean }>(assigned: readonly T[]): T[] {
    const meIndex = assigned.findIndex((item) => item.isMe);
    if (meIndex <= 0) return [...assigned];
    const next = [...assigned];
    const [me] = next.splice(meIndex, 1);
    next.unshift(me);
    return next;
}

export function sliceParticipantGrid<T>(
    ordered: readonly T[],
    expanded: boolean,
    cap: number = GRID_TILE_CAP,
): GridSlice<T> {
    if (expanded || ordered.length <= cap) {
        return { items: [...ordered], overflowCount: 0, showOverflowTile: false, expanded };
    }
    const visible = Math.max(1, cap - 1);
    return {
        items: ordered.slice(0, visible),
        overflowCount: ordered.length - visible,
        showOverflowTile: true,
        expanded: false,
    };
}

export function faceLayout(shape: AvatarShape): FaceLayout {
    const tall = shape === 'capsule';
    const ey = shape === 'dome' ? 27 : tall ? 22.5 : 23.5;
    const dx = tall ? 4.8 : shape === 'diamond' ? 5.4 : 6;
    return {
        tall,
        ey,
        dx,
        lx: 24 - dx,
        rx: 24 + dx,
        my: ey + 6.6,
        sweat: SWEAT_BY_SHAPE[shape] ?? [33.4, 12.4],
    };
}

export function faceStateFor(completed: boolean, sessionLive: boolean): AvatarFaceState {
    if (completed) return 'done';
    if (sessionLive) return 'live';
    return 'waiting';
}

/** 상태별 독립 솔트. 폴링 중에도 같은 identity 는 같은 표정을 유지한다. */
export function expressionSalt(state: AvatarFaceState, stableKey: string): string {
    return `expr:${state}:${stableKey}`;
}

export function expressionFor(state: AvatarFaceState, stableKey: string): AvatarExpression {
    const list = EXPRESSIONS_BY_STATE[state];
    const hash = fnv1a32(expressionSalt(state, stableKey));
    return list[hash % list.length];
}

export function shouldShowMemberScrollHint(opts: {
    width: number;
    scrollHeight: number;
    clientHeight: number;
    scrollTop: number;
}): boolean {
    if (opts.width >= 600) return false;
    if (opts.scrollHeight <= opts.clientHeight + 1) return false;
    return opts.scrollTop + opts.clientHeight < opts.scrollHeight - 2;
}

export function cloudScallopPath(
    cx: number = CLOUD_CENTER.x,
    cy: number = CLOUD_CENTER.y,
    radius: number = CLOUD_R,
    scallopR: number = CLOUD_SCALLOP_R,
    count: number = CLOUD_SCALLOP_N,
): string {
    const centers: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
        centers.push({
            x: cx + radius * Math.cos(angle),
            y: cy + radius * Math.sin(angle),
        });
    }

    const outer: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i += 1) {
        const c0 = centers[i];
        const c1 = centers[(i + 1) % count];
        const dx = c1.x - c0.x;
        const dy = c1.y - c0.y;
        const dist = Math.hypot(dx, dy) || 1;
        const midX = c0.x + dx * 0.5;
        const midY = c0.y + dy * 0.5;
        const height = Math.sqrt(Math.max(0, scallopR * scallopR - (dist * 0.5) ** 2));
        const rx = -dy / dist;
        const ry = dx / dist;
        const pA = { x: midX + rx * height, y: midY + ry * height };
        const pB = { x: midX - rx * height, y: midY - ry * height };
        const dA = Math.hypot(pA.x - cx, pA.y - cy);
        const dB = Math.hypot(pB.x - cx, pB.y - cy);
        outer.push(dA >= dB ? pA : pB);
    }

    const fmt = (value: number) => Number(value.toFixed(2));
    let path = `M${fmt(outer[count - 1].x)} ${fmt(outer[count - 1].y)}`;
    for (let i = 0; i < count; i += 1) {
        path += `A${scallopR} ${scallopR} 0 0 1 ${fmt(outer[i].x)} ${fmt(outer[i].y)}`;
    }
    return `${path}Z`;
}

export const CLOUD_PATH = cloudScallopPath();

export const SHAPE_PATHS: Record<Exclude<AvatarShape, 'circle' | 'squircle' | 'capsule' | 'diamond' | 'cloud'>, string> = {
    hexagon:
        'M21.2 4.1a5.6 5.6 0 0 1 5.6 0l12.1 7a5.6 5.6 0 0 1 2.8 4.8v14.2a5.6 5.6 0 0 1-2.8 4.8l-12.1 7a5.6 5.6 0 0 1-5.6 0l-12.1-7a5.6 5.6 0 0 1-2.8-4.8V15.9a5.6 5.6 0 0 1 2.8-4.8z',
    dome: 'M4 41V24a20 20 0 0 1 40 0v17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',
    octagon:
        'M44.33 27.42Q44.33 32.42 40.79 35.95L35.95 40.79Q32.42 44.33 27.42 44.33L20.58 44.33Q15.58 44.33 12.05 40.79L7.21 35.95Q3.67 32.42 3.67 27.42L3.67 20.58Q3.67 15.58 7.21 12.05L12.05 7.21Q15.58 3.67 20.58 3.67L27.42 3.67Q32.42 3.67 35.95 7.21L40.79 12.05Q44.33 15.58 44.33 20.58Z',
};

export function avatarTileHeight(size: number): number {
    const mark = size + 8;
    const nickname = size <= 32 ? 16 : 18;
    return mark + 4 + nickname;
}

export function avatarGridMetrics(width: number, height: number): {
    columns: number;
    size: number;
    compact: boolean;
} {
    const compact = width < 600;
    const expanded = width >= 840;
    const short = height <= 620;
    if (expanded) return { columns: 4, size: 44, compact: false };
    if (compact) return { columns: 5, size: short ? 32 : 40, compact: true };
    return { columns: 5, size: short ? 32 : 40, compact: false };
}

export function todayCompletionCounts(participants: readonly AvatarParticipantInput[]): {
    completed: number;
    joined: number;
} {
    return {
        completed: participants.filter((person) => person.completed).length,
        joined: participants.length,
    };
}
