import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TrackSegment from '../components/today/TrackSegment';
import MovementRow from '../components/today/MovementRow';
import MovementSheet from '../components/today/MovementSheet';
import { WbPrimaryButton, WbTonalButton } from '../components/wb/WbButtons';
import WbSkeleton from '../components/wb/WbSkeleton';
import { LIVE_ROOM_COPY } from '../components/liveRoom/liveRoomCopy';
import PlanASplit from '../components/liveRoom/PlanASplit';
import ParticipantAvatarGrid from '../features/live-wod/ParticipantAvatarGrid';
import {
    PARTICIPANT_AVATAR_COPY,
    formatLiveCount,
    todayCompletedLabel,
} from '../features/live-wod/participantAvatarCopy';
import { todayCompletionCounts, type AvatarParticipantInput } from '../features/live-wod/participantAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import { useDelayedFlag } from '../hooks/useDelayedFlag';
import { useWindowClass } from '../hooks/useWindowClass';
import { getMovement } from '../lib/catalog';
import { TRACKS, type ActiveMove, type MovementSwap, type PoolWod, type TrackId } from '../lib/catalogTypes';
import { formatClockPadded } from '../lib/formatDisplay';
import {
    completeSession,
    getActiveRoom,
    isUnchangedActiveRoom,
    joinSession,
    LiveWodApiError,
    participantKey,
    persistJoinedSessionId,
    persistLiveTrack,
    persistNickname,
    persistPendingEnter,
    readJoinedSessionId,
    readPendingEnter,
    readStoredLiveTrack,
    readStoredNickname,
    rememberClockOffset,
    serverNowMs,
    type ActiveRoomSnapshot,
    type LiveSessionSnapshot,
} from '../lib/liveWodApi';
import {
    countdownRemainingSec,
    deriveSessionStatus,
    elapsedSec,
    pollIntervalMs,
    type DerivedRoomStatus,
} from '../lib/liveRoomTimer';
import { baseMovesFromWod, compactMeasure, swapMove } from '../lib/movementSwap';
import { horizontalPadding } from '../lib/windowClass';

const TIMER_TICK_MS = 250;
const CTA_HEIGHT = 52;
const LOADING_RETRY_MS = 3000;
const OFFLINE_SLOT_HEIGHT = 72;
const ACTION_ERROR_SLOT_HEIGHT = 28;
const KO_WRAP = { wordBreak: 'keep-all', overflowWrap: 'break-word' } as const;

type PagePhase = 'loading' | 'ready' | 'error';

function asPoolWod(value: unknown): PoolWod | null {
    if (!value || typeof value !== 'object') return null;
    const wod = value as PoolWod;
    if (!wod.title || !Array.isArray(wod.movements)) return null;
    return wod;
}

function errorMessage(error: unknown): { code: string; message: string } {
    if (error instanceof LiveWodApiError) {
        if (error.status === 404 || error.code === 'room_not_found') {
            return { code: 'room_not_found', message: LIVE_ROOM_COPY.notFound };
        }
        if (error.code === 'room_full') return { code: 'room_full', message: LIVE_ROOM_COPY.roomFull };
        if (error.code === 'session_ended') return { code: 'session_ended', message: LIVE_ROOM_COPY.sessionEnded };
        if (error.code === 'network_error' || error.status === 0) {
            return { code: 'network_error', message: LIVE_ROOM_COPY.network };
        }
        return { code: error.code, message: error.message };
    }
    return { code: 'network_error', message: LIVE_ROOM_COPY.network };
}

export interface LiveRoomPageProps {
    pollWaitingMs?: number;
    pollIdleMs?: number;
}

export default function LiveRoomPage({ pollWaitingMs = 3000, pollIdleMs = 5000 }: LiveRoomPageProps) {
    const { code: rawCode } = useParams<{ code: string }>();
    const navigate = useNavigate();
    const code = (rawCode ?? '').trim().toLowerCase();
    const { user, ready } = useAuth();
    const { lang, copy } = useLocale();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';

    const [phase, setPhase] = useState<PagePhase>('loading');
    const [snapshot, setSnapshot] = useState<ActiveRoomSnapshot | null>(null);
    const [error, setError] = useState<{ code: string; message: string } | null>(null);
    const [offline, setOffline] = useState(false);
    const [nickname, setNickname] = useState(() => readStoredNickname());
    const [track, setTrack] = useState<TrackId>(() => readStoredLiveTrack());
    const [entered, setEntered] = useState(() => Boolean(readStoredNickname()) && readPendingEnter(code));
    const [joined, setJoined] = useState(false);
    const [completed, setCompleted] = useState(false);
    const [resultSeconds, setResultSeconds] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [nowMs, setNowMs] = useState(() => serverNowMs());
    const [openSlot, setOpenSlot] = useState<number | null>(null);
    const [localMoves, setLocalMoves] = useState<ActiveMove[] | null>(null);
    const [shortViewport, setShortViewport] = useState(
        () => typeof window !== 'undefined' && window.innerHeight <= 640,
    );
    const [viewport, setViewport] = useState(() => ({
        width: typeof window !== 'undefined' ? window.innerWidth : 390,
        height: typeof window !== 'undefined' ? window.innerHeight : 844,
    }));
    const [participantId, setParticipantId] = useState<number | null>(null);
    const slowLoad = useDelayedFlag(phase === 'loading', LOADING_RETRY_MS);

    const versionRef = useRef<string | null>(null);
    const snapshotRef = useRef<ActiveRoomSnapshot | null>(null);
    const pollTimerRef = useRef<number | null>(null);
    const joiningRef = useRef(false);

    const session: LiveSessionSnapshot | null = snapshot?.session ?? null;
    const derived: DerivedRoomStatus = deriveSessionStatus(session, nowMs);

    const selectedWod = useMemo(() => {
        if (!session) return null;
        return asPoolWod(session.wod?.[track]);
    }, [session, track]);

    const moves = useMemo(() => {
        if (localMoves) return localMoves;
        if (!selectedWod) return [];
        return baseMovesFromWod(selectedWod, lang);
    }, [localMoves, selectedWod, lang]);

    useEffect(() => {
        setLocalMoves(null);
        setOpenSlot(null);
    }, [selectedWod, lang]);

    const applySnapshot = useCallback((next: ActiveRoomSnapshot) => {
        snapshotRef.current = next;
        versionRef.current = next.version;
        rememberClockOffset(next.server_now_ms);
        setSnapshot(next);
        setNowMs(serverNowMs());
        setPhase('ready');
        setError(null);
        setOffline(false);
    }, []);

    const sync = useCallback(
        async (opts?: { initial?: boolean }) => {
            if (!code) {
                setPhase('error');
                setError({ code: 'room_not_found', message: LIVE_ROOM_COPY.notFound });
                return;
            }
            try {
                const since = opts?.initial ? null : versionRef.current;
                const result = await getActiveRoom(code, since);
                rememberClockOffset(result.server_now_ms);
                setNowMs(serverNowMs());
                if (isUnchangedActiveRoom(result)) {
                    setOffline(false);
                    if (opts?.initial) setPhase('ready');
                    return;
                }
                applySnapshot(result);
            } catch (err) {
                const mapped = errorMessage(err);
                if (snapshotRef.current && mapped.code === 'network_error') {
                    setOffline(true);
                    return;
                }
                setPhase('error');
                setError(mapped);
            }
        },
        [applySnapshot, code],
    );

    const stopPolling = useCallback(() => {
        if (pollTimerRef.current != null) {
            window.clearTimeout(pollTimerRef.current);
            pollTimerRef.current = null;
        }
    }, []);

    const schedulePoll = useCallback(() => {
        stopPolling();
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const status = deriveSessionStatus(snapshotRef.current?.session ?? null, serverNowMs());
        const wait = pollIntervalMs(status, pollWaitingMs, pollIdleMs);
        pollTimerRef.current = window.setTimeout(() => {
            void sync().finally(() => schedulePoll());
        }, wait);
    }, [pollIdleMs, pollWaitingMs, stopPolling, sync]);

    useEffect(() => {
        if (!ready) return;
        setPhase('loading');
        void sync({ initial: true }).finally(() => schedulePoll());
        return () => stopPolling();
    }, [ready, sync, schedulePoll, stopPolling]);

    useEffect(() => {
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                stopPolling();
                return;
            }
            void sync().finally(() => schedulePoll());
        };
        const onOnline = () => {
            void sync().finally(() => schedulePoll());
        };
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('online', onOnline);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('online', onOnline);
        };
    }, [schedulePoll, stopPolling, sync]);

    useEffect(() => {
        const id = window.setInterval(() => setNowMs(serverNowMs()), TIMER_TICK_MS);
        return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
        const onResize = () => {
            setShortViewport(window.innerHeight <= 640);
            setViewport({ width: window.innerWidth, height: window.innerHeight });
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const tryJoin = useCallback(async () => {
        if (!session || !code) return false;
        const nick = nickname.trim();
        if (!nick) {
            setActionError(LIVE_ROOM_COPY.nicknameRequired);
            return false;
        }
        if (joiningRef.current) return false;
        joiningRef.current = true;
        setBusy(true);
        setActionError(null);
        try {
            const key = participantKey(user?.id);
            const result = await joinSession(code, session.id, {
                participant_key: key,
                nickname: nick,
                track,
            });
            persistNickname(nick);
            persistLiveTrack(track);
            persistJoinedSessionId(code, session.id);
            persistPendingEnter(code, false);
            setJoined(true);
            setEntered(true);
            if (typeof result.participant_id === 'number') setParticipantId(result.participant_id);
            if (result.completed_at_ms != null) setCompleted(true);
            if (result.nickname) setNickname(result.nickname);
            void sync();
            return true;
        } catch (err) {
            const mapped = errorMessage(err);
            setActionError(mapped.message);
            return false;
        } finally {
            joiningRef.current = false;
            setBusy(false);
        }
    }, [code, nickname, session, sync, track, user?.id]);

    useEffect(() => {
        if (!session || !code) return;
        const storedJoin = readJoinedSessionId(code);
        if (storedJoin !== session.id) return;
        setJoined(true);
        setEntered(true);
        const nick = nickname.trim() || readStoredNickname();
        if (!nick) return;
        void joinSession(code, session.id, {
            participant_key: participantKey(user?.id),
            nickname: nick,
            track,
        })
            .then((result) => {
                if (typeof result.participant_id === 'number') setParticipantId(result.participant_id);
                if (result.nickname) setNickname(result.nickname);
                if (result.completed_at_ms != null) setCompleted(true);
            })
            .catch(() => undefined);
        // 재입장 복원은 세션이 바뀔 때만 수행한다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [code, session?.id, user?.id]);

    useEffect(() => {
        if (!entered || joined || !session) return;
        if (derived === 'ended') return;
        void tryJoin();
    }, [derived, entered, joined, session, tryJoin]);

    const handleEnter = async () => {
        const nick = nickname.trim();
        if (!nick) {
            setActionError(LIVE_ROOM_COPY.nicknameRequired);
            return;
        }
        persistNickname(nick);
        persistLiveTrack(track);
        persistPendingEnter(code, true);
        setEntered(true);
        setActionError(null);
        if (session && derived !== 'ended') {
            await tryJoin();
        }
    };

    const handleTrackChange = (next: TrackId) => {
        setTrack(next);
        persistLiveTrack(next);
        if (joined && session && derived !== 'ended') {
            void joinSession(code, session.id, {
                participant_key: participantKey(user?.id),
                nickname: nickname.trim() || readStoredNickname(),
                track: next,
            }).catch(() => undefined);
        }
    };

    const handleComplete = async () => {
        if (!session) return;
        setBusy(true);
        setActionError(null);
        try {
            const result = await completeSession(code, session.id, {
                participant_key: participantKey(user?.id),
                nickname: nickname.trim() || undefined,
                track,
            });
            setCompleted(true);
            setJoined(true);
            setResultSeconds(result.result_seconds);
            persistJoinedSessionId(code, session.id);
            void sync();
        } catch (err) {
            setActionError(errorMessage(err).message);
        } finally {
            setBusy(false);
        }
    };

    const openMove = openSlot != null ? moves[openSlot] : undefined;
    const openMovement = openMove ? getMovement(openMove.movementId) : undefined;

    const handleSwap = (swap: MovementSwap) => {
        if (openSlot == null) return;
        setLocalMoves(swapMove(moves, openSlot, swap, lang));
        setOpenSlot(null);
    };

    const showEntry = phase === 'ready' && !entered;
    const showWaiting = phase === 'ready' && entered && (derived === 'none' || derived === 'waiting');
    const showLive = phase === 'ready' && entered && !completed && (derived === 'countdown' || derived === 'running');
    const showEnded = phase === 'ready' && entered && derived === 'ended' && !completed;

    const timerLabel =
        derived === 'countdown' && session
            ? formatClockPadded(countdownRemainingSec(session, nowMs))
            : session
              ? formatClockPadded(elapsedSec(session, nowMs))
              : '00:00';

    const primaryCta = (() => {
        if (phase !== 'ready') return null;
        if (!entered) {
            return {
                label: LIVE_ROOM_COPY.enter,
                tone: 'active' as const,
                onClick: () => void handleEnter(),
            };
        }
        if (completed) {
            return {
                label: LIVE_ROOM_COPY.completedBadge,
                tone: 'done' as const,
            };
        }
        if (joined && derived === 'running') {
            return {
                label: LIVE_ROOM_COPY.complete,
                tone: 'active' as const,
                onClick: () => void handleComplete(),
            };
        }
        return {
            label: LIVE_ROOM_COPY.complete,
            tone: 'idle' as const,
        };
    })();

    const tightViewport = viewport.height <= 620;
    const compact = windowClass === 'compact';
    const compactShort = tightViewport && !expanded;
    const statusBlockHeight = compactShort ? 56 : compact || shortViewport ? 72 : 96;
    const contentMaxWidth = expanded ? 1120 : 560;
    const sessionLive = derived === 'countdown' || derived === 'running';
    const roomParticipants: AvatarParticipantInput[] = snapshot
        ? snapshot.participants.map((person) => ({
              nickname: person.nickname,
              track: person.track,
              completed: person.completed,
              participant_id: (person as { participant_id?: number }).participant_id,
          }))
        : [];
    const todayCounts = todayCompletionCounts(roomParticipants);

    const countsBar = snapshot ? (
        <Box
            data-live-counts=""
            sx={{
                mt: expanded ? 0 : compactShort ? 0.5 : shortViewport ? 1 : 2,
                display: 'flex',
                gap: 2,
                bgcolor: expanded ? 'transparent' : '#1C1C1E',
                px: expanded ? 0 : 2,
                py: compactShort ? 0.5 : shortViewport ? 1 : 1.5,
                minHeight: compactShort ? 32 : shortViewport ? 44 : 56,
                alignItems: 'center',
                borderRadius: expanded ? 0 : '12px',
                border: expanded ? 'none' : '1px solid rgba(255,255,255,0.12)',
                boxSizing: 'border-box',
            }}
        >
            <Typography sx={{ color: '#AEAEB2' }}>
                {PARTICIPANT_AVATAR_COPY.cumulativeJoined}{' '}
                <Box component="span" sx={{ color: '#F5F5F7', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatLiveCount(snapshot.counts.joined)}
                </Box>
            </Typography>
            <Typography sx={{ color: '#AEAEB2' }}>
                {PARTICIPANT_AVATAR_COPY.cumulativeCompleted}{' '}
                <Box component="span" sx={{ color: '#F5F5F7', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatLiveCount(snapshot.counts.completed)}
                </Box>
            </Typography>
        </Box>
    ) : null;

    const membersBlock =
        snapshot && entered ? (
            <Box
                data-live-members-panel=""
                sx={{
                    mt: expanded ? 0 : compactShort ? 0.5 : 1.5,
                    minHeight: 0,
                    flex: compactShort ? 1 : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: compactShort || compact ? 'hidden' : 'visible',
                }}
            >
                {expanded ? (
                    <>
                        <Box
                            data-live-counts-divider=""
                            sx={{ mt: 1.5, mb: 1.5, borderTop: '1px solid #2C2C2E', height: 0 }}
                        />
                        <Typography sx={{ color: '#F5F5F7', mb: 0.5, fontWeight: 600 }}>
                            {PARTICIPANT_AVATAR_COPY.membersTogether}
                        </Typography>
                        <Typography data-today-complete="" sx={{ color: '#AEAEB2', mb: 1 }}>
                            {todayCompletedLabel(todayCounts.completed, todayCounts.joined)}
                        </Typography>
                    </>
                ) : (
                    <Box
                        data-live-members-header=""
                        sx={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: 1,
                            mb: compactShort ? 0.5 : 1,
                            flexShrink: 0,
                        }}
                    >
                        <Typography sx={{ color: '#F5F5F7', fontWeight: 600 }}>
                            {PARTICIPANT_AVATAR_COPY.membersTogether}
                        </Typography>
                        <Typography data-today-complete="" sx={{ color: '#AEAEB2', flexShrink: 0 }}>
                            {todayCompletedLabel(todayCounts.completed, todayCounts.joined)}
                        </Typography>
                    </Box>
                )}
                <ParticipantAvatarGrid
                    participants={roomParticipants}
                    nickname={nickname}
                    participantId={participantId}
                    sessionLive={sessionLive}
                    width={viewport.width}
                    height={viewport.height}
                    compactScroll={compactShort || compact}
                    fillHeight={compactShort}
                    visibleRows={compactShort ? 1 : compact ? 2 : undefined}
                />
            </Box>
        ) : null;

    const trackBlock = showEntry ? (
        <Box sx={{ mt: 3 }}>
            <Typography sx={{ color: '#AEAEB2', mb: 1 }}>{LIVE_ROOM_COPY.nickname}</Typography>
            <Box
                component="input"
                value={nickname}
                maxLength={20}
                aria-label={LIVE_ROOM_COPY.nickname}
                placeholder={LIVE_ROOM_COPY.nicknamePlaceholder}
                onChange={(event) => setNickname(event.target.value)}
                sx={{
                    width: '100%',
                    height: 48,
                    minHeight: 48,
                    boxSizing: 'border-box',
                    bgcolor: 'transparent',
                    color: '#F5F5F7',
                    border: 'none',
                    borderBottom: '1px solid #2C2C2E',
                    fontSize: 16,
                    fontWeight: 400,
                    outline: 'none',
                    px: 0,
                }}
            />
            <Box sx={{ mt: 2 }}>
                <TrackSegment track={track} copy={copy} onChange={handleTrackChange} />
            </Box>
        </Box>
    ) : (
        <Box sx={{ mt: compact ? 1 : 2 }}>
            <TrackSegment
                track={track}
                copy={copy}
                onChange={handleTrackChange}
                disabled={completed || derived === 'ended'}
            />
        </Box>
    );

    const statusBlock =
        showLive || completed ? (
            <Box
                data-live-status=""
                sx={{
                    mt: compactShort ? 0.5 : compact ? 1 : shortViewport ? 1.5 : 3,
                    minHeight: statusBlockHeight,
                    height: statusBlockHeight,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-start',
                }}
            >
                {showLive ? (
                    <>
                        <Typography sx={{ color: '#AEAEB2', height: 24, lineHeight: '24px' }}>
                            {derived === 'countdown' ? LIVE_ROOM_COPY.countdownLabel : LIVE_ROOM_COPY.elapsedLabel}
                        </Typography>
                        <Typography
                            data-live-timer=""
                            sx={{
                                mt: 0.5,
                                height: compactShort ? 32 : compact || shortViewport ? 48 : 64,
                                lineHeight: compactShort ? '32px' : compact || shortViewport ? '48px' : '64px',
                                fontSize: compactShort ? '1.75rem' : compact || shortViewport ? '2.25rem' : '3rem',
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#F5F5F7',
                            }}
                        >
                            {timerLabel}
                        </Typography>
                    </>
                ) : (
                    <>
                        <Typography
                            sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                alignSelf: 'flex-start',
                                height: 24,
                                minHeight: 24,
                                px: 1.5,
                                bgcolor: '#1C1C1E',
                                color: '#4ADE80',
                                fontWeight: 700,
                            }}
                        >
                            {LIVE_ROOM_COPY.completedBadge}
                        </Typography>
                        <Typography
                            sx={{
                                mt: 0.5,
                                height: shortViewport ? 48 : 64,
                                lineHeight: shortViewport ? '48px' : '64px',
                                fontSize: shortViewport ? '2.25rem' : '3rem',
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#F5F5F7',
                            }}
                        >
                            {formatClockPadded(resultSeconds ?? (session ? elapsedSec(session, nowMs) : 0))}
                        </Typography>
                    </>
                )}
            </Box>
        ) : null;

    const wodBlock = session ? (
        <Box
            sx={{
                mt: compactShort ? 0.5 : compact ? 1.5 : 3,
                flexShrink: 0,
                ...(compactShort
                    ? {
                          '& [data-exercise-row] > *': {
                              height: 36,
                              minHeight: 36,
                          },
                      }
                    : {}),
            }}
            data-live-wod=""
        >
            <Typography sx={{ color: '#AEAEB2', mb: compactShort ? 0.25 : 1 }}>{LIVE_ROOM_COPY.wodPreview}</Typography>
            {TRACKS.map((id) => {
                const wod = asPoolWod(session.wod?.[id]);
                if (!wod) return null;
                if (entered && id !== track) return null;
                return (
                    <Typography
                        key={id}
                        sx={{
                            color: id === track ? '#F5F5F7' : '#AEAEB2',
                            fontWeight: id === track ? 700 : 400,
                            mb: 0.5,
                        }}
                    >
                        {copy.tracks[id]} {wod.title[lang]}
                    </Typography>
                );
            })}
            {entered
                ? moves.map((move) => (
                      <Box key={`${move.slot}-${move.movementId}`} data-exercise-row="">
                          <MovementRow
                              move={{
                                  ...move,
                                  displayValue: compactMeasure(move.displayValue, lang),
                              }}
                              lang={lang}
                              swapBadge={copy.swapBadge}
                              onOpen={(slot) => {
                                  if (getMovement(moves[slot]?.movementId)) setOpenSlot(slot);
                              }}
                          />
                      </Box>
                  ))
                : null}
        </Box>
    ) : null;

    const mainColumn = (
        <>
            {trackBlock}
            <Box
                data-action-error-slot=""
                sx={{ minHeight: compactShort && !actionError ? 0 : ACTION_ERROR_SLOT_HEIGHT, mt: compactShort ? 0.5 : 1 }}
            >
                {actionError ? (
                    <Typography sx={{ color: '#F87171', ...KO_WRAP }}>{actionError}</Typography>
                ) : null}
            </Box>
            {showWaiting ? (
                <Box sx={{ mt: 2 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '1.15rem', ...KO_WRAP }}>
                        {LIVE_ROOM_COPY.waitingTitle}
                    </Typography>
                    <Typography sx={{ color: '#AEAEB2', mt: 0.5, ...KO_WRAP }}>
                        {joined
                            ? LIVE_ROOM_COPY.waitingJoined
                            : derived === 'none'
                              ? LIVE_ROOM_COPY.waitingNoSession
                              : LIVE_ROOM_COPY.waitingReady}
                    </Typography>
                </Box>
            ) : null}
            {statusBlock}
            {showEnded ? (
                <Typography sx={{ mt: 3, color: '#AEAEB2' }}>{LIVE_ROOM_COPY.endedHint}</Typography>
            ) : null}
            {wodBlock}
        </>
    );

    const sideColumn = (
        <>
            {countsBar}
            {membersBlock}
        </>
    );

    return (
        <Box
            data-live-room=""
            sx={{
                minHeight: '100dvh',
                height: compactShort ? '100dvh' : undefined,
                bgcolor: '#000000',
                color: '#F5F5F7',
                overflowX: 'hidden',
                overflowY: compactShort ? 'hidden' : undefined,
                display: 'flex',
                flexDirection: 'column',
                wordBreak: 'keep-all',
                overflowWrap: 'break-word',
                fontWeight: 400,
            }}
        >
            <Box
                data-plan-a-body=""
                sx={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    px: `${pad}px`,
                    pt: shortViewport ? 1 : 2,
                    pb: primaryCta
                        ? compactShort
                            ? `calc(${CTA_HEIGHT + 16}px + env(safe-area-inset-bottom, 0px))`
                            : `calc(${CTA_HEIGHT + 32}px + env(safe-area-inset-bottom, 0px))`
                        : 'calc(24px + env(safe-area-inset-bottom, 0px))',
                    boxSizing: 'border-box',
                    maxWidth: contentMaxWidth,
                    width: '100%',
                    mx: 'auto',
                    display: compactShort ? 'flex' : undefined,
                    flexDirection: compactShort ? 'column' : undefined,
                    overflow: compactShort ? 'hidden' : undefined,
                }}
            >
                {phase === 'loading' ? (
                    <Box aria-busy="true" aria-label={LIVE_ROOM_COPY.loading} data-live-loading="">
                        <WbSkeleton height={shortViewport ? 28 : 36} />
                        <Box sx={{ mt: 0.5, minHeight: 24 }}>
                            <WbSkeleton height={20} width="60%" />
                        </Box>
                        <Box sx={{ mt: shortViewport ? 1 : 2 }}>
                            <WbSkeleton height={shortViewport ? 44 : 56} />
                        </Box>
                        <Box sx={{ mt: 2 }}>
                            <WbSkeleton height={48} />
                        </Box>
                        <Box sx={{ mt: 1, minHeight: ACTION_ERROR_SLOT_HEIGHT }} />
                        <Box sx={{ mt: shortViewport ? 1.5 : 3 }}>
                            <WbSkeleton height={statusBlockHeight} />
                        </Box>
                        <Box sx={{ mt: 3 }}>
                            <WbSkeleton height={20} width="40%" />
                            <Box sx={{ mt: 1 }}>
                                <WbSkeleton height={48} />
                            </Box>
                            <Box sx={{ mt: 1 }}>
                                <WbSkeleton height={48} />
                            </Box>
                            <Box sx={{ mt: 1 }}>
                                <WbSkeleton height={48} />
                            </Box>
                        </Box>
                        <Box
                            data-avatar-grid=""
                            data-avatar-state="loading"
                            aria-hidden
                            sx={{
                                mt: 2,
                                display: 'grid',
                                gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                                gap: 1,
                            }}
                        >
                            {Array.from({ length: 10 }, (_, index) => (
                                <Box
                                    key={index}
                                    sx={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: '50%',
                                        bgcolor: '#1C1C1E',
                                        mx: 'auto',
                                    }}
                                />
                            ))}
                        </Box>
                        <Box
                            data-loading-retry-slot=""
                            sx={{ mt: 3, minHeight: 48, height: 48 }}
                        >
                            {slowLoad ? (
                                <WbTonalButton
                                    onClick={() => {
                                        setPhase('loading');
                                        void sync({ initial: true });
                                    }}
                                    sx={{ minHeight: 48, width: '100%' }}
                                >
                                    {LIVE_ROOM_COPY.retry}
                                </WbTonalButton>
                            ) : null}
                        </Box>
                    </Box>
                ) : null}

                {phase === 'error' && error ? (
                    <Box>
                        <Typography sx={{ color: '#F5F5F7', fontWeight: 700, fontSize: '1.25rem', ...KO_WRAP }}>
                            {error.message}
                        </Typography>
                        <Box sx={{ mt: 3 }}>
                            {error.code === 'room_not_found' ? (
                                <WbTonalButton onClick={() => navigate('/')} sx={{ minHeight: 48, width: '100%' }}>
                                    {LIVE_ROOM_COPY.goHome}
                                </WbTonalButton>
                            ) : (
                                <WbTonalButton onClick={() => void sync({ initial: true })} sx={{ minHeight: 48, width: '100%' }}>
                                    {LIVE_ROOM_COPY.retry}
                                </WbTonalButton>
                            )}
                        </Box>
                    </Box>
                ) : null}

                {phase === 'ready' && snapshot ? (
                    <>
                        <Box
                            data-offline-slot=""
                            sx={{
                                minHeight: !offline ? 0 : OFFLINE_SLOT_HEIGHT,
                                height: !offline ? 0 : OFFLINE_SLOT_HEIGHT,
                                mb: !offline ? 0 : shortViewport ? 1 : 2,
                                overflow: 'hidden',
                            }}
                        >
                            {offline ? (
                                <Box
                                    sx={{
                                        height: '100%',
                                        px: 1.5,
                                        bgcolor: '#1C1C1E',
                                        border: '1px solid #2C2C2E',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        boxSizing: 'border-box',
                                    }}
                                >
                                    <Typography sx={{ flex: 1, color: '#F5F5F7' }}>{LIVE_ROOM_COPY.offline}</Typography>
                                    <WbTonalButton
                                        onClick={() => void sync()}
                                        sx={{ minHeight: 48, minWidth: 48, px: 2 }}
                                    >
                                        {LIVE_ROOM_COPY.retry}
                                    </WbTonalButton>
                                </Box>
                            ) : null}
                        </Box>

                        <Typography
                            component="h1"
                            sx={{
                                fontWeight: 700,
                                fontSize: shortViewport ? '1.2rem' : '1.5rem',
                                color: '#F5F5F7',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {snapshot.room.title}
                        </Typography>
                        <Box sx={{ mt: compactShort ? 0 : 0.5, minHeight: compactShort ? 0 : 24 }}>
                            {snapshot.room.schedule_note && !compactShort ? (
                                <Typography sx={{ color: '#AEAEB2' }}>{snapshot.room.schedule_note}</Typography>
                            ) : null}
                        </Box>

                        {!expanded ? countsBar : null}

                        {expanded ? (
                            <Box sx={{ mt: 2 }}>
                                <PlanASplit expanded main={mainColumn} side={sideColumn} />
                            </Box>
                        ) : (
                            <Box
                                sx={{
                                    flex: compactShort ? 1 : undefined,
                                    minHeight: 0,
                                    display: compactShort ? 'flex' : undefined,
                                    flexDirection: compactShort ? 'column' : undefined,
                                    overflow: compactShort ? 'hidden' : undefined,
                                }}
                            >
                                {mainColumn}
                                {membersBlock}
                            </Box>
                        )}
                    </>
                ) : null}
            </Box>

            {primaryCta ? (
                <Box
                    data-live-cta=""
                    sx={{
                        position: 'fixed',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        px: `${pad}px`,
                        pt: 1.5,
                        pb: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                        bgcolor: '#000000',
                        boxSizing: 'border-box',
                    }}
                >
                    <Box
                        sx={{
                            maxWidth: contentMaxWidth,
                            mx: 'auto',
                            display: 'flex',
                            justifyContent: expanded ? 'flex-start' : 'stretch',
                        }}
                    >
                        <WbPrimaryButton
                            disabled={busy || primaryCta.tone !== 'active'}
                            onClick={primaryCta.tone === 'active' ? primaryCta.onClick : undefined}
                            data-cta-tone={primaryCta.tone}
                            sx={{
                                minHeight: CTA_HEIGHT,
                                height: CTA_HEIGHT,
                                width: expanded ? 440 : '100%',
                                maxWidth: expanded ? 440 : '100%',
                                transition: 'none',
                                opacity: 1,
                                bgcolor: primaryCta.tone === 'active' ? '#38BDF8' : '#1C1C1E',
                                color:
                                    primaryCta.tone === 'active'
                                        ? '#000000'
                                        : primaryCta.tone === 'done'
                                          ? '#4ADE80'
                                          : '#8B98A5',
                                '&:hover': {
                                    bgcolor: primaryCta.tone === 'active' ? '#38BDF8' : '#1C1C1E',
                                    color:
                                        primaryCta.tone === 'active'
                                            ? '#000000'
                                            : primaryCta.tone === 'done'
                                              ? '#4ADE80'
                                              : '#8B98A5',
                                },
                                '&.Mui-disabled': {
                                    opacity: 1,
                                    bgcolor: primaryCta.tone === 'active' ? '#38BDF8' : '#1C1C1E',
                                    color:
                                        primaryCta.tone === 'active'
                                            ? '#000000'
                                            : primaryCta.tone === 'done'
                                              ? '#4ADE80'
                                              : '#8B98A5',
                                    WebkitTextFillColor:
                                        primaryCta.tone === 'active'
                                            ? '#000000'
                                            : primaryCta.tone === 'done'
                                              ? '#4ADE80'
                                              : '#8B98A5',
                                },
                            }}
                        >
                            {primaryCta.label}
                        </WbPrimaryButton>
                    </Box>
                </Box>
            ) : null}

            {openMovement ? (
                <MovementSheet
                    movement={openMovement}
                    lang={lang}
                    copy={copy}
                    windowClass={windowClass}
                    onClose={() => setOpenSlot(null)}
                    onSwap={handleSwap}
                    currentMovementIds={moves.map((move) => move.movementId)}
                />
            ) : null}
        </Box>
    );
}
