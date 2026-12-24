import { useMemo, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
    AVATAR_DONE_BADGE,
    AVATAR_DONE_RING,
    AVATAR_INK,
    AVATAR_ME_RING,
    CLOUD_PATH,
    SHAPE_PATHS,
    assignParticipantAvatars,
    avatarGridMetrics,
    avatarTileHeight,
    faceLayout,
    faceStateFor,
    pinCurrentUserFirst,
    sliceParticipantGrid,
    todayCompletionCounts,
    type AssignedParticipantAvatar,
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

function Face({ shape, state }: { shape: AvatarShape; state: AvatarFaceState }) {
    const { ey, lx, rx, sweat } = faceLayout(shape);
    if (state === 'waiting') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <circle cx={lx} cy={ey} r="2.5" stroke="none" />
                <circle cx={rx} cy={ey} r="2.5" stroke="none" />
                <path
                    d={`M${lx} ${ey + 6.2} Q 24 ${ey + 9.4} ${rx} ${ey + 6.2}`}
                    fill="none"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                />
            </g>
        );
    }
    if (state === 'live') {
        return (
            <g fill={AVATAR_INK} stroke={AVATAR_INK}>
                <path d={`M${lx - 3.2} ${ey - 5.2} L${lx + 2.6} ${ey - 3.6}`} fill="none" strokeWidth="1.7" strokeLinecap="round" />
                <path d={`M${rx + 3.2} ${ey - 5.2} L${rx - 2.6} ${ey - 3.6}`} fill="none" strokeWidth="1.7" strokeLinecap="round" />
                <ellipse cx={lx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <ellipse cx={rx} cy={ey} rx="2.1" ry="2.8" stroke="none" />
                <path d={`M${lx} ${ey + 7.2} H${rx}`} fill="none" strokeWidth="1.8" strokeLinecap="round" />
                <path
                    d={`M${sweat[0]} ${sweat[1]} c 0 0 2.3 2.6 2.3 4.1 a 2.3 2.3 0 1 1 -4.6 0 c 0 -1.5 2.3 -4.1 2.3 -4.1z`}
                    opacity="0.9"
                    stroke="none"
                />
            </g>
        );
    }
    return (
        <g fill="none" stroke={AVATAR_INK} strokeWidth="1.8" strokeLinecap="round">
            <path d={`M${lx - 2.6} ${ey + 0.4} Q ${lx} ${ey - 3.2} ${lx + 2.6} ${ey + 0.4}`} />
            <path d={`M${rx - 2.6} ${ey + 0.4} Q ${rx} ${ey - 3.2} ${rx + 2.6} ${ey + 0.4}`} />
            <path d={`M${lx} ${ey + 6.4} Q 24 ${ey + 10} ${rx} ${ey + 6.4}`} />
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
    size,
}: {
    assigned: AssignedParticipantAvatar;
    state: AvatarFaceState;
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
                sx={{ display: 'block' }}
            >
                <ShapeFill shape={assigned.shape} color={assigned.color} />
                <Face shape={assigned.shape} state={state} />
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
                data-avatar-grid=""
                data-avatar-state={sessionLive ? 'live' : 'waiting'}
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
                    const label = item.isMe ? PARTICIPANT_AVATAR_COPY.me : item.participant.nickname;
                    return (
                        <Box
                            key={item.identity}
                            data-avatar-tile=""
                            data-avatar-me={item.isMe ? '' : undefined}
                            data-avatar-face={state}
                            sx={{
                                minWidth: 0,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 0.5,
                            }}
                        >
                            <AvatarMark assigned={item} state={state} size={metrics.size} />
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
