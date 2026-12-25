import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
    AVATAR_DONE_BADGE,
    AVATAR_DONE_RING,
    AVATAR_HIGHLIGHT,
    AVATAR_INK,
    AVATAR_ME_RING,
    CLOUD_PATH,
    SHAPE_PATHS,
    assignParticipantAvatars,
    avatarGridMetrics,
    avatarTileHeight,
    expressionFor,
    faceLayout,
    faceStateFor,
    pinCurrentUserFirst,
    shouldShowMemberScrollHint,
    sliceParticipantGrid,
    todayCompletionCounts,
    type AssignedParticipantAvatar,
    type AvatarExpression,
    type AvatarFaceState,
    type AvatarParticipantInput,
    type AvatarShape,
} from './participantAvatar';
import {
    PARTICIPANT_AVATAR_COPY,
    avatarAriaLabel,
    overflowLabel,
    todayCompletedLabel,
} from './participantAvatarCopy';

const KO_WRAP = { wordBreak: 'keep-all', overflowWrap: 'break-word' } as const;

export interface ParticipantAvatarGridProps {
    participants: readonly AvatarParticipantInput[];
    nickname?: string | null;
    participantId?: number | string | null;
    sessionLive?: boolean;
    loading?: boolean;
    error?: boolean;
    onRetry?: () => void;
    width: number;
    height: number;
    showTodayCounts?: boolean;
    compactScroll?: boolean;
    fillHeight?: boolean;
    visibleRows?: number;
}

function ShapeFill({ shape, color }: { shape: AvatarShape; color: string }) {
    if (shape === 'circle') return <circle cx="24" cy="24" r="21" fill={color} />;
    if (shape === 'squircle') return <rect x="3.5" y="3.5" width="41" height="41" rx="14" fill={color} />;
    if (shape === 'capsule') return <rect x="10" y="2.5" width="28" height="43" rx="14" fill={color} />;
    if (shape === 'diamond') {
        return <rect x="9.2" y="9.2" width="29.6" height="29.6" rx="7" transform="rotate(45 24 24)" fill={color} />;
    }
    if (shape === 'cloud') return <path d={CLOUD_PATH} fill={color} />;
    return <path d={SHAPE_PATHS[shape]} fill={color} />;
}

function SweatDrop({ sweat }: { sweat: readonly [number, number] }) {
    return (
        <path
            d={`M${sweat[0]} ${sweat[1]} c 0 0 2.3 2.6 2.3 4.1 a 2.3 2.3 0 1 1 -4.6 0 c 0 -1.5 2.3 -4.1 2.3 -4.1z`}
            fill={AVATAR_INK}
            opacity="0.9"
            stroke="none"
        />
    );
}

function Highlight({ x, y }: { x: number; y: number }) {
    return <circle cx={x + 0.85} cy={y - 0.85} r="0.85" fill={AVATAR_HIGHLIGHT} stroke="none" />;
}

function Wink({ x, y }: { x: number; y: number }) {
    return (
        <path
            d={`M${x - 2.6} ${y + 0.4} Q ${x} ${y - 3.2} ${x + 2.6} ${y + 0.4}`}
            fill="none"
            stroke={AVATAR_INK}
            strokeWidth="1.8"
            strokeLinecap="round"
        />
    );
}

function StarEye({ x, y }: { x: number; y: number }) {
    return (
        <path
            d={`M${x} ${y - 2.5} L${x + 0.75} ${y - 0.75} L${x + 2.5} ${y} L${x + 0.75} ${y + 0.75} L${x} ${y + 2.5} L${x - 0.75} ${y + 0.75} L${x - 2.5} ${y} L${x - 0.75} ${y - 0.75} Z`}
            fill={AVATAR_INK}
            stroke="none"
        />
    );
}

function Face({ shape, expression }: { shape: AvatarShape; expression: AvatarExpression }) {
    const { ey, lx, rx, my, sweat } = faceLayout(shape);
    const mouthSpan = rx - lx;
    const wave = mouthSpan / 3;

    if (expression === 'calm') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.5" stroke="none" />
                <circle cx={rx} cy={ey} r="2.5" stroke="none" />
                <path
                    d={`M21.5 ${ey + 6.5} q2.5 1.8 5 0`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'curious') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <path
                    d={`M${lx - 2.4} ${ey - 4.6} L${lx + 2.2} ${ey - 5.4}`}
                    fill="none"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                />
                <circle cx={lx} cy={ey} r="2.7" stroke="none" />
                <circle cx={rx} cy={ey + 0.3} r="2.2" stroke="none" />
                <path
                    d={`M${lx + 0.6} ${my} Q 24 ${my + 2.2} ${rx - 0.8} ${my - 0.2}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'chill') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <ellipse cx={lx} cy={ey + 0.4} rx="2.5" ry="1.35" stroke="none" />
                <ellipse cx={rx} cy={ey + 0.4} rx="2.5" ry="1.35" stroke="none" />
                <path
                    d={`M${lx + 0.4} ${my + 0.4} Q 24 ${my + 2} ${rx - 0.4} ${my + 0.4}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'ready') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <ellipse cx={lx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <ellipse cx={rx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <Highlight x={lx} y={ey} />
                <Highlight x={rx} y={ey} />
                <path
                    d={`M19.8 ${ey + 5.8} q4.2 3.8 8.4 0`}
                    fill="none"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'focused') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <path
                    d={`M${lx - 2.8} ${ey - 4.3} L${lx + 2.6} ${ey - 4.0}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <path
                    d={`M${rx + 2.8} ${ey - 4.3} L${rx - 2.6} ${ey - 4.0}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <ellipse cx={lx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <ellipse cx={rx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <path d={`M${lx} ${my} H${rx}`} fill="none" strokeWidth="1.8" strokeLinecap="round" />
                <SweatDrop sweat={sweat} />
            </g>
        );
    }

    if (expression === 'pumped') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.9" stroke="none" />
                <circle cx={rx} cy={ey} r="2.9" stroke="none" />
                <Highlight x={lx} y={ey} />
                <Highlight x={rx} y={ey} />
                <path d={`M${lx} ${my - 0.2} Q 24 ${my + 5.2} ${rx} ${my - 0.2} Z`} stroke="none" />
            </g>
        );
    }

    if (expression === 'grit') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <path
                    d={`M${lx - 2.3} ${ey - 2} L${lx + 1.7} ${ey} L${lx - 2.3} ${ey + 2}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d={`M${rx + 2.3} ${ey - 2} L${rx - 1.7} ${ey} L${rx + 2.3} ${ey + 2}`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d={`M${lx} ${my} q ${wave / 2} 1.5 ${wave} 0 q ${wave / 2} -1.5 ${wave} 0 q ${wave / 2} 1.5 ${wave} 0`}
                    fill="none"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <SweatDrop sweat={sweat} />
            </g>
        );
    }

    if (expression === 'wink-go') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <Wink x={lx} y={ey} />
                <circle cx={rx} cy={ey} r="2.3" stroke="none" />
                <path
                    d={`M${lx} ${my + 0.5} Q 24 ${my + 1.4} ${rx} ${my - 1.5}`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'huff') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.6" stroke="none" />
                <circle cx={rx} cy={ey} r="2.6" stroke="none" />
                <circle cx="24" cy={my + 0.4} r="1.45" fill="none" strokeWidth="1.7" />
                <SweatDrop sweat={sweat} />
            </g>
        );
    }

    if (expression === 'steady') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.3" stroke="none" />
                <circle cx={rx} cy={ey} r="2.3" stroke="none" />
                <path d={`M${lx + 0.4} ${my} H${rx - 0.4}`} fill="none" strokeWidth="1.8" strokeLinecap="round" />
            </g>
        );
    }

    if (expression === 'joy') {
        return (
            <g fill="none" stroke={AVATAR_INK} strokeWidth="1.8" strokeLinecap="round">
                <path d={`M${lx - 2.6} ${ey + 0.4} Q ${lx} ${ey - 3.2} ${lx + 2.6} ${ey + 0.4}`} />
                <path d={`M${rx - 2.6} ${ey + 0.4} Q ${rx} ${ey - 3.2} ${rx + 2.6} ${ey + 0.4}`} />
                <path d={`M${lx} ${my} Q 24 ${my + 3.6} ${rx} ${my}`} />
            </g>
        );
    }

    if (expression === 'beam') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.4" stroke="none" />
                <circle cx={rx} cy={ey} r="2.4" stroke="none" />
                <path d={`M${lx - 0.4} ${my - 0.4} Q 24 ${my + 5.6} ${rx + 0.4} ${my - 0.4} Z`} stroke="none" />
            </g>
        );
    }

    if (expression === 'wink-yay') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <Wink x={lx} y={ey} />
                <path
                    d={`M${rx - 2.6} ${ey + 0.4} Q ${rx} ${ey - 3.2} ${rx + 2.6} ${ey + 0.4}`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
                <path
                    d={`M${lx} ${my} Q 24 ${my + 3.6} ${rx} ${my}`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'sparkle') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <StarEye x={lx} y={ey} />
                <StarEye x={rx} y={ey} />
                <path
                    d={`M${lx} ${my} Q 24 ${my + 3.2} ${rx} ${my}`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </g>
        );
    }

    if (expression === 'relieved') {
        return (
            <g fill="none" stroke={AVATAR_INK} strokeWidth="1.8" strokeLinecap="round">
                <path d={`M${lx - 2.4} ${ey - 0.2} Q ${lx} ${ey + 2.6} ${lx + 2.4} ${ey - 0.2}`} />
                <path d={`M${rx - 2.4} ${ey - 0.2} Q ${rx} ${ey + 2.6} ${rx + 2.4} ${ey - 0.2}`} />
                <path d={`M${lx + 0.6} ${my + 0.2} Q 24 ${my + 2.2} ${rx - 0.6} ${my + 0.2}`} />
            </g>
        );
    }

    return (
        <g fill={AVATAR_INK} stroke={AVATAR_INK}>
            <ellipse cx={lx} cy={ey} rx="2.2" ry="2.8" stroke="none" />
            <ellipse cx={rx} cy={ey} rx="2.2" ry="2.8" stroke="none" />
            <path
                d={`M${lx - 0.4} ${my - 0.2} Q 24 ${my + 4.2} ${rx + 0.4} ${my - 0.2}`}
                fill="none"
                strokeWidth="1.9"
                strokeLinecap="round"
            />
        </g>
    );
}

function DoneBadge({ outsideRing }: { outsideRing: boolean }) {
    return (
        <Box
            data-avatar-done=""
            aria-hidden
            sx={{
                position: 'absolute',
                right: outsideRing ? -5 : -2,
                bottom: outsideRing ? -5 : -2,
                width: 16,
                height: 16,
                borderRadius: '50%',
                bgcolor: AVATAR_DONE_BADGE,
                border: `2px solid ${AVATAR_DONE_RING}`,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <Box
                component="svg"
                viewBox="0 0 12 12"
                sx={{ width: 10, height: 10, display: 'block' }}
            >
                <path
                    d="M2.4 6.2 L4.8 8.5 L9.6 3.4"
                    fill="none"
                    stroke={AVATAR_INK}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </Box>
        </Box>
    );
}

function AvatarMark({
    assigned,
    state,
    expression,
    size,
}: {
    assigned: AssignedParticipantAvatar;
    state: AvatarFaceState;
    expression: AvatarExpression;
    size: number;
}) {
    const ring = assigned.isMe ? 2 : 0;
    const outer = size + ring * 2 + (assigned.isMe ? 4 : 0);
    return (
        <Box
            sx={{
                position: 'relative',
                width: outer,
                height: outer,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                border: assigned.isMe ? `2px solid ${AVATAR_ME_RING}` : '2px solid transparent',
                boxSizing: 'border-box',
            }}
        >
            <Box
                component="svg"
                viewBox="0 0 48 48"
                width={size}
                height={size}
                aria-hidden
                data-avatar-shape={assigned.shape}
                data-avatar-color={assigned.color}
                data-avatar-expression={expression}
                sx={{ display: 'block' }}
            >
                <ShapeFill shape={assigned.shape} color={assigned.color} />
                <Face shape={assigned.shape} expression={expression} />
            </Box>
            {state === 'done' ? <DoneBadge outsideRing={assigned.isMe} /> : null}
        </Box>
    );
}

function SkeletonTile({ size }: { size: number }) {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            <Box
                aria-hidden
                sx={{
                    width: size,
                    height: size,
                    borderRadius: '50%',
                    bgcolor: '#1C1C1E',
                }}
            />
            <Box aria-hidden sx={{ width: '70%', height: 10, bgcolor: '#1C1C1E' }} />
        </Box>
    );
}

export default function ParticipantAvatarGrid({
    participants,
    nickname,
    participantId,
    sessionLive = false,
    loading = false,
    error = false,
    onRetry,
    width,
    height,
    showTodayCounts = false,
    compactScroll = false,
    fillHeight = false,
    visibleRows,
}: ParticipantAvatarGridProps) {
    const rowHeight = avatarTileHeight(avatarGridMetrics(width, height).size);
    const clippedHeight = visibleRows != null ? rowHeight * visibleRows : undefined;
    const [expanded, setExpanded] = useState(false);
    const [showScrollHint, setShowScrollHint] = useState(false);
    const gridRef = useRef<HTMLDivElement | null>(null);
    const metrics = avatarGridMetrics(width, height);
    const today = todayCompletionCounts(participants);

    const assigned = useMemo(
        () =>
            pinCurrentUserFirst(
                assignParticipantAvatars(participants, {
                    nickname,
                    participantId,
                }),
            ),
        [participants, nickname, participantId],
    );

    const slice = sliceParticipantGrid(assigned, expanded);

    const updateScrollHint = useCallback(() => {
        const el = gridRef.current;
        if (!el) {
            setShowScrollHint(false);
            return;
        }
        setShowScrollHint(
            shouldShowMemberScrollHint({
                width,
                scrollHeight: el.scrollHeight,
                clientHeight: el.clientHeight,
                scrollTop: el.scrollTop,
            }),
        );
    }, [width]);

    useEffect(() => {
        updateScrollHint();
        const el = gridRef.current;
        if (!el) return undefined;
        const onScroll = () => updateScrollHint();
        el.addEventListener('scroll', onScroll, { passive: true });
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => updateScrollHint()) : null;
        observer?.observe(el);
        return () => {
            el.removeEventListener('scroll', onScroll);
            observer?.disconnect();
        };
    }, [updateScrollHint, slice.items.length, expanded, loading, error, participants.length]);

    let body: ReactNode;
    if (loading) {
        body = (
            <Box
                data-avatar-grid=""
                data-avatar-state="loading"
                aria-busy="true"
                aria-label={PARTICIPANT_AVATAR_COPY.loading}
                sx={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${metrics.columns}, minmax(0, 1fr))`,
                    gap: 1,
                }}
            >
                {Array.from({ length: metrics.columns * 2 }, (_, index) => (
                    <SkeletonTile key={index} size={metrics.size} />
                ))}
            </Box>
        );
    } else if (error) {
        body = (
            <Box data-avatar-grid="" data-avatar-state="error">
                <Typography sx={{ color: '#AEAEB2', ...KO_WRAP }}>{PARTICIPANT_AVATAR_COPY.error}</Typography>
                {onRetry ? (
                    <Box
                        component="button"
                        type="button"
                        onClick={onRetry}
                        sx={{
                            mt: 1,
                            minHeight: 48,
                            px: 2,
                            border: '1px solid #2C2C2E',
                            bgcolor: 'transparent',
                            color: '#F5F5F7',
                            fontWeight: 600,
                            fontSize: 16,
                            cursor: 'pointer',
                        }}
                    >
                        {PARTICIPANT_AVATAR_COPY.retry}
                    </Box>
                ) : null}
            </Box>
        );
    } else if (participants.length === 0) {
        body = (
            <Typography data-avatar-grid="" data-avatar-state="empty" sx={{ color: '#8B98A5', ...KO_WRAP }}>
                {PARTICIPANT_AVATAR_COPY.empty}
            </Typography>
        );
    } else {
        body = (
            <Box
                sx={{
                    position: 'relative',
                    minHeight: 0,
                    flex: fillHeight && clippedHeight == null ? 1 : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                <Box
                    ref={gridRef}
                    data-avatar-grid=""
                    data-avatar-state={sessionLive ? 'live' : 'waiting'}
                    aria-label={showScrollHint ? PARTICIPANT_AVATAR_COPY.scrollForMore : undefined}
                    onScroll={updateScrollHint}
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${metrics.columns}, minmax(0, 1fr))`,
                        gap: metrics.size <= 32 ? 0.75 : 1,
                        overflowY: compactScroll || expanded || fillHeight ? 'auto' : 'visible',
                        height: clippedHeight,
                        maxHeight: clippedHeight
                            ? clippedHeight
                            : fillHeight
                              ? '100%'
                              : compactScroll
                                ? expanded
                                    ? 240
                                    : metrics.size * 2 + 56
                                : expanded
                                  ? 420
                                  : 'none',
                        minHeight: 0,
                        flex: fillHeight && clippedHeight == null ? 1 : undefined,
                    }}
                >
                    {slice.items.map((item) => {
                        const state = faceStateFor(item.participant.completed, sessionLive);
                        const expression = expressionFor(state, item.identity);
                        const label = item.isMe ? PARTICIPANT_AVATAR_COPY.me : item.participant.nickname;
                        return (
                            <Box
                                key={item.identity}
                                data-avatar-tile=""
                                data-avatar-me={item.isMe ? '' : undefined}
                                data-avatar-face={state}
                                data-avatar-expression={expression}
                                sx={{
                                    minWidth: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 0.5,
                                }}
                            >
                                <AvatarMark assigned={item} state={state} expression={expression} size={metrics.size} />
                                <Typography
                                    title={item.participant.nickname}
                                    aria-label={avatarAriaLabel(item.participant.nickname, state, item.isMe)}
                                    sx={{
                                        width: '100%',
                                        maxWidth: '100%',
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        textAlign: 'center',
                                        fontSize: metrics.size <= 32 ? 11 : 12,
                                        fontWeight: item.isMe ? 600 : 400,
                                        color: '#F5F5F7',
                                        ...KO_WRAP,
                                    }}
                                >
                                    {label}
                                </Typography>
                            </Box>
                        );
                    })}
                    {slice.showOverflowTile ? (
                        <Box
                            component="button"
                            type="button"
                            data-avatar-overflow=""
                            aria-expanded={false}
                            aria-label={PARTICIPANT_AVATAR_COPY.expandAll}
                            onClick={() => setExpanded(true)}
                            sx={{
                                minWidth: 0,
                                minHeight: metrics.size,
                                border: '1px solid #2C2C2E',
                                bgcolor: 'transparent',
                                color: '#F5F5F7',
                                fontWeight: 600,
                                fontSize: 13,
                                cursor: 'pointer',
                                ...KO_WRAP,
                            }}
                        >
                            {overflowLabel(slice.overflowCount)}
                        </Box>
                    ) : null}
                    {expanded && assigned.length > 18 ? (
                        <Box
                            component="button"
                            type="button"
                            data-avatar-collapse=""
                            aria-expanded={true}
                            onClick={() => setExpanded(false)}
                            sx={{
                                minWidth: 0,
                                minHeight: metrics.size,
                                border: '1px solid #2C2C2E',
                                bgcolor: 'transparent',
                                color: '#F5F5F7',
                                fontWeight: 600,
                                fontSize: 13,
                                cursor: 'pointer',
                                ...KO_WRAP,
                            }}
                        >
                            {PARTICIPANT_AVATAR_COPY.collapse}
                        </Box>
                    ) : null}
                </Box>
                {showScrollHint ? (
                    <Box
                        data-avatar-scroll-hint=""
                        aria-hidden
                        sx={{
                            pointerEvents: 'none',
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: 28,
                            background: 'linear-gradient(to bottom, rgba(0,0,0,0), #000000)',
                        }}
                    />
                ) : null}
            </Box>
        );
    }

    return (
        <Box
            data-live-members=""
            sx={{
                minWidth: 0,
                minHeight: 0,
                flex: fillHeight ? 1 : undefined,
                display: fillHeight ? 'flex' : undefined,
                flexDirection: fillHeight ? 'column' : undefined,
                overflow: fillHeight ? 'hidden' : undefined,
            }}
        >
            {showTodayCounts && !loading && !error ? (
                <Typography data-today-complete="" sx={{ color: '#AEAEB2', mb: 1, ...KO_WRAP }}>
                    {todayCompletedLabel(today.completed, today.joined)}
                </Typography>
            ) : null}
            {body}
        </Box>
    );
}
