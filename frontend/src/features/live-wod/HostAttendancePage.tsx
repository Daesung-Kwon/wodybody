import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { WbPrimaryButton, WbTonalButton } from '../../components/wb/WbButtons';
import WbSkeleton from '../../components/wb/WbSkeleton';
import PlanASplit from '../../components/liveRoom/PlanASplit';
import { useAuth } from '../../contexts/AuthContext';
import { useDelayedFlag } from '../../hooks/useDelayedFlag';
import { useWindowClass } from '../../hooks/useWindowClass';
import {
    getActiveRoom,
    getHostAttendance,
    isUnchangedActiveRoom,
    LiveWodApiError,
    manageSession,
    mergeOrAdjustParticipant,
    type ActiveRoomSnapshot,
    type AttendanceMark,
    type HostAttendanceResponse,
} from '../../lib/liveWodApi';
import type { TrackId } from '../../lib/catalogTypes';
import { formatClock } from '../../lib/formatDisplay';
import { horizontalPadding } from '../../lib/windowClass';
import {
    consumeHostKeyFromLocation,
    extractHostKeyFromPastedLink,
    inviteUrlFor,
    persistHostKey,
} from './hostAuth';
import { HOST_COPY, KO_WRAP, TRACK_LABEL, mergeOptionLabel } from './hostCopy';
import { attendanceCsvText, copyTextToClipboard } from './hostCsv';
import { recordServerNowSample } from './clockSync';

const CTA_HEIGHT = 52;
const POLL_MS = 5000;
const LOADING_RETRY_MS = 3000;
const ACTION_ERROR_SLOT_HEIGHT = 28;

const WEEK_NICKNAME_SX = {
    fontWeight: 700,
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    wordBreak: 'keep-all',
} as const;

type PagePhase = 'loading' | 'ready' | 'error' | 'unauthorized';
type HostTab = 'today' | 'week';

interface MemberView {
    participant_id: number;
    nickname: string;
    track: TrackId | null;
    marks: AttendanceMark[];
    today: AttendanceMark;
    resultSeconds: number | null;
}

function weekPercent(rate: number): string {
    return `${Math.round((Number.isFinite(rate) ? rate : 0) * 100)}%`;
}

function statusLabel(state: AttendanceMark, waiting = false): string {
    if (state === 'completed') return HOST_COPY.completed;
    if (state === 'joined') return waiting ? HOST_COPY.waitingBadge : HOST_COPY.joined;
    return HOST_COPY.absent;
}

function statusColor(state: AttendanceMark): string {
    if (state === 'completed') return '#4ADE80';
    if (state === 'joined') return '#AEAEB2';
    return '#8B98A5';
}

function errorFrom(err: unknown): { phase: PagePhase; message: string } {
    if (err instanceof LiveWodApiError) {
        if (err.status === 401 || err.status === 403) {
            return { phase: 'unauthorized', message: HOST_COPY.unauthorizedTitle };
        }
        if (err.status === 404 || err.code === 'room_not_found') {
            return { phase: 'error', message: HOST_COPY.notFound };
        }
        if (err.code === 'network_error' || err.status === 0) {
            return { phase: 'error', message: HOST_COPY.network };
        }
        return { phase: 'error', message: err.message };
    }
    return { phase: 'error', message: HOST_COPY.network };
}

function buildMembers(attendance: HostAttendanceResponse): MemberView[] {
    const todayById = new Map(attendance.today.rows.map((row) => [row.participant_id, row]));
    const lastMark = (marks: AttendanceMark[]): AttendanceMark => marks[marks.length - 1] ?? 'none';
    if (attendance.week.rows.length > 0) {
        return attendance.week.rows.map((row) => {
            const today = todayById.get(row.participant_id);
            return {
                participant_id: row.participant_id,
                nickname: row.nickname,
                track: today?.track ?? row.track ?? null,
                marks: row.marks,
                today: today ? today.state : lastMark(row.marks) === 'none' ? 'none' : lastMark(row.marks),
                resultSeconds: today?.result_seconds ?? null,
            };
        });
    }
    return attendance.today.rows.map((row) => ({
        participant_id: row.participant_id,
        nickname: row.nickname,
        track: row.track,
        marks: [],
        today: row.state,
        resultSeconds: row.result_seconds,
    }));
}

function WeekDots({ marks }: { marks: AttendanceMark[] }) {
    const dots = marks.length === 7 ? marks : [...marks, ...Array(Math.max(0, 7 - marks.length)).fill('none')].slice(0, 7);
    return (
        <Box sx={{ display: 'flex', gap: '6px', alignItems: 'center' }} aria-hidden>
            {dots.map((mark, index) => (
                <Box
                    key={`${mark}-${index}`}
                    sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        bgcolor: mark === 'completed' ? '#F5F5F7' : 'transparent',
                        border: mark === 'completed' ? 'none' : '1.5px solid #8B98A5',
                        boxSizing: 'border-box',
                    }}
                />
            ))}
        </Box>
    );
}

export interface HostAttendancePageProps {
    pollMs?: number;
}

export default function HostAttendancePage({ pollMs = POLL_MS }: HostAttendancePageProps) {
    const { code: rawCode } = useParams<{ code: string }>();
    const code = (rawCode ?? '').trim().toLowerCase();
    const navigate = useNavigate();
    const { user, ready } = useAuth();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';

    const [phase, setPhase] = useState<PagePhase>('loading');
    const [error, setError] = useState<string | null>(null);
    const [queryRejected, setQueryRejected] = useState(false);
    const [hostToken, setHostToken] = useState<string | null>(null);
    const [attendance, setAttendance] = useState<HostAttendanceResponse | null>(null);
    const [active, setActive] = useState<ActiveRoomSnapshot | null>(null);
    const [tab, setTab] = useState<HostTab>('today');
    const [sheetOpen, setSheetOpen] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);
    const [fallbackText, setFallbackText] = useState<string | null>(null);
    const [fakeDoorOpen, setFakeDoorOpen] = useState(false);
    const [mergeOpen, setMergeOpen] = useState(false);
    const [adjustTarget, setAdjustTarget] = useState<MemberView | null>(null);
    const [endConfirmOpen, setEndConfirmOpen] = useState(false);
    const [mergeSource, setMergeSource] = useState<number | ''>('');
    const [mergeTarget, setMergeTarget] = useState<number | ''>('');
    const [pasteValue, setPasteValue] = useState('');
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [shortViewport, setShortViewport] = useState(
        () => typeof window !== 'undefined' && window.innerHeight <= 620,
    );
    const slowLoad = useDelayedFlag(phase === 'loading', LOADING_RETRY_MS);

    const pollRef = useRef<number | null>(null);
    const attendanceRef = useRef<HostAttendanceResponse | null>(null);
    const hostTokenRef = useRef<string | null>(null);
    hostTokenRef.current = hostToken;

    const members = useMemo(() => (attendance ? buildMembers(attendance) : []), [attendance]);
    const memberCount = attendance?.limits.member_count ?? members.length;
    const empty = phase === 'ready' && memberCount === 0;
    const overLimit = Boolean(attendance?.limits.over_free_limit) && memberCount > 0;
    const inviteUrl = inviteUrlFor(code);
    const roomTitle = active?.room.title || attendance?.summary_text.split('\n')[0] || code;
    const sessionStatus = active?.session?.status ?? null;
    const sessionLive = sessionStatus === 'countdown' || sessionStatus === 'running';
    const sessionWaiting = sessionStatus === 'waiting' || sessionStatus == null;
    const sessionEnded = sessionStatus === 'ended';
    const duplicates = useMemo(() => {
        const counts = new Map<string, number>();
        for (const member of members) counts.set(member.nickname, (counts.get(member.nickname) ?? 0) + 1);
        return members.filter((member) => (counts.get(member.nickname) ?? 0) > 1);
    }, [members]);

    const auth = useMemo(() => ({ hostToken }), [hostToken]);

    const load = useCallback(
        async (opts?: { initial?: boolean; hostToken?: string | null }) => {
            if (!code) {
                setPhase('error');
                setError(HOST_COPY.notFound);
                return;
            }
            const requestAuth = {
                hostToken: opts?.hostToken !== undefined ? opts.hostToken : hostTokenRef.current,
            };
            const requestSentMs = Date.now();
            try {
                const [nextAttendance, nextActive] = await Promise.all([
                    getHostAttendance(code, requestAuth, { days: 7 }),
                    getActiveRoom(code),
                ]);
                const responseReceivedMs = Date.now();
                recordServerNowSample(requestSentMs, responseReceivedMs, nextAttendance.server_now_ms);
                recordServerNowSample(requestSentMs, responseReceivedMs, nextActive.server_now_ms);
                attendanceRef.current = nextAttendance;
                setAttendance(nextAttendance);
                if (!isUnchangedActiveRoom(nextActive)) setActive(nextActive);
                setPhase('ready');
                setError(null);
            } catch (err) {
                if (err instanceof LiveWodApiError) {
                    recordServerNowSample(requestSentMs, Date.now(), err.serverNowMs);
                }
                const mapped = errorFrom(err);
                if (!opts?.initial && attendanceRef.current && mapped.message === HOST_COPY.network) {
                    setError(mapped.message);
                    return;
                }
                setPhase(mapped.phase);
                setError(mapped.message);
            }
        },
        [code],
    );

    useEffect(() => {
        const onResize = () => setShortViewport(window.innerHeight <= 620);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        if (!ready) return;
        const consumed = consumeHostKeyFromLocation(code);
        setQueryRejected(consumed.queryRejected);
        setHostToken(consumed.token);
        if (consumed.queryRejected && !consumed.token && !user) {
            setPhase('unauthorized');
            setError(HOST_COPY.queryRejected);
            return;
        }
        if (!consumed.token && !user) {
            setPhase('unauthorized');
            setError(HOST_COPY.unauthorizedTitle);
            return;
        }
        setPhase('loading');
        void load({ initial: true, hostToken: consumed.token });
    }, [code, load, ready, user]);

    useEffect(() => {
        if (phase !== 'ready') return;
        const tick = () => {
            if (document.visibilityState === 'hidden') return;
            void load();
        };
        pollRef.current = window.setInterval(tick, pollMs);
        return () => {
            if (pollRef.current != null) window.clearInterval(pollRef.current);
        };
    }, [load, phase, pollMs]);

    const copyValue = async (label: string, value: string) => {
        const ok = await copyTextToClipboard(value);
        if (ok) {
            setCopied(label);
            setFallbackText(null);
        } else {
            setFallbackText(value);
        }
    };

    const handleSession = async (action: 'start' | 'end', allowRestart = false) => {
        setBusy(true);
        setActionError(null);
        const requestSentMs = Date.now();
        try {
            const result = await manageSession(
                code,
                {
                    action,
                    wod_source: 'today_auto',
                    countdown_sec: 10,
                    ...(allowRestart ? { allow_restart: true } : {}),
                },
                auth,
            );
            recordServerNowSample(requestSentMs, Date.now(), result.server_now_ms);
            setEndConfirmOpen(false);
            await load();
        } catch (err) {
            setActionError(err instanceof LiveWodApiError ? err.message : HOST_COPY.network);
        } finally {
            setBusy(false);
        }
    };

    const handleMerge = async () => {
        if (mergeSource === '' || mergeTarget === '' || mergeSource === mergeTarget) return;
        setBusy(true);
        setActionError(null);
        try {
            await mergeOrAdjustParticipant(
                code,
                { source_participant_id: mergeSource, target_participant_id: mergeTarget },
                auth,
            );
            setMergeOpen(false);
            await load();
        } catch (err) {
            setActionError(err instanceof LiveWodApiError ? err.message : HOST_COPY.network);
        } finally {
            setBusy(false);
        }
    };

    const handleAdjust = async (state: AttendanceMark) => {
        if (!adjustTarget) return;
        const sessionId = active?.session?.id;
        if (!sessionId) {
            setActionError(HOST_COPY.noSession);
            return;
        }
        setBusy(true);
        setActionError(null);
        try {
            await mergeOrAdjustParticipant(
                code,
                { attendance: { session_id: sessionId, participant_id: adjustTarget.participant_id, state } },
                auth,
            );
            setAdjustTarget(null);
            await load();
        } catch (err) {
            setActionError(err instanceof LiveWodApiError ? err.message : HOST_COPY.network);
        } finally {
            setBusy(false);
        }
    };

    const handlePasteOpen = () => {
        const token = extractHostKeyFromPastedLink(pasteValue);
        if (!token) {
            setError(HOST_COPY.queryRejected);
            return;
        }
        persistHostKey(code, token);
        setHostToken(token);
        setQueryRejected(false);
        setPhase('loading');
        void getHostAttendance(code, { hostToken: token }, { days: 7 })
            .then(async (next) => {
                attendanceRef.current = next;
                setAttendance(next);
                const snapshot = await getActiveRoom(code);
                if (!isUnchangedActiveRoom(snapshot)) setActive(snapshot);
                setPhase('ready');
                setError(null);
            })
            .catch((err) => {
                const mapped = errorFrom(err);
                setPhase(mapped.phase);
                setError(mapped.message);
            });
    };

    const overlayOpen = sheetOpen || fakeDoorOpen || mergeOpen || Boolean(adjustTarget) || endConfirmOpen;
    const showFixedFooter = !shortViewport && phase === 'ready';
    const footerPad = showFixedFooter
        ? `calc(${empty ? 88 : overLimit ? 220 : 168}px + env(safe-area-inset-bottom, 0px))`
        : shortViewport && phase === 'ready'
          ? `calc(${CTA_HEIGHT + 32}px + env(safe-area-inset-bottom, 0px))`
          : 'calc(24px + env(safe-area-inset-bottom, 0px))';

    const extras = (
        <>
            {!empty ? (
                <Box
                    component="button"
                    type="button"
                    onClick={() =>
                        attendance ? void copyValue('csv', attendanceCsvText(attendance.csv)) : undefined
                    }
                    sx={{
                        width: '100%',
                        minHeight: 48,
                        height: 48,
                        bgcolor: 'transparent',
                        color: '#F5F5F7',
                        border: 'none',
                        fontSize: 16,
                        cursor: 'pointer',
                    }}
                >
                    {copied === 'csv' ? HOST_COPY.copied : HOST_COPY.copyCsv}
                </Box>
            ) : null}
            {overLimit ? (
                <Box
                    component="button"
                    type="button"
                    onClick={() => setFakeDoorOpen(true)}
                    sx={{
                        width: '100%',
                        minHeight: 48,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 1.5,
                        bgcolor: '#1C1C1E',
                        color: '#F5F5F7',
                        border: '1px solid #2C2C2E',
                        cursor: 'pointer',
                    }}
                >
                    <Typography sx={{ fontSize: 14 }}>{HOST_COPY.fakeDoor}</Typography>
                    <ChevronRightIcon sx={{ color: '#8B98A5' }} />
                </Box>
            ) : null}
        </>
    );

    const primaryCta = empty
        ? { label: copied === 'invite' ? HOST_COPY.copied : HOST_COPY.copyInvite, onClick: () => void copyValue('invite', inviteUrl) }
        : {
              label: copied === 'summary' ? HOST_COPY.copied : HOST_COPY.copySummary,
              onClick: () => (attendance ? void copyValue('summary', attendance.summary_text) : undefined),
          };

    return (
        <Box
            data-host-attendance=""
            sx={{
                minHeight: '100dvh',
                bgcolor: '#000000',
                color: '#F5F5F7',
                overflowX: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                ...KO_WRAP,
            }}
        >
            <Box
                sx={{
                    minHeight: 56,
                    display: 'flex',
                    alignItems: 'center',
                    px: `${Math.max(0, pad - 8)}px`,
                    gap: 0.5,
                }}
            >
                <IconButton
                    aria-label={HOST_COPY.back}
                    onClick={() => navigate(-1)}
                    sx={{ width: 48, height: 48, color: '#F5F5F7' }}
                >
                    <ArrowBackIcon />
                </IconButton>
                <Typography
                    component="h1"
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        fontWeight: 700,
                        fontSize: 18,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {phase === 'ready' ? roomTitle : HOST_COPY.tabToday}
                </Typography>
                {phase === 'ready' ? (
                    <Box
                        component="button"
                        type="button"
                        onClick={() => void copyValue('invite', inviteUrl)}
                        sx={{
                            minHeight: 48,
                            height: 48,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            px: 1,
                            bgcolor: 'transparent',
                            color: '#F5F5F7',
                            border: 'none',
                            cursor: 'pointer',
                        }}
                    >
                        <ContentCopyOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography sx={{ fontSize: 15 }}>{copied === 'invite' ? HOST_COPY.copied : HOST_COPY.copyLink}</Typography>
                    </Box>
                ) : null}
            </Box>

            <Box
                sx={{
                    flex: 1,
                    px: `${pad}px`,
                    pb: footerPad,
                    maxWidth: expanded ? 1120 : 560,
                    width: '100%',
                    mx: 'auto',
                    boxSizing: 'border-box',
                }}
                data-plan-a-body=""
            >
                {phase === 'loading' ? (
                    <Box aria-busy="true" aria-label={HOST_COPY.loading} data-host-loading="">
                        <WbSkeleton height={72} />
                        <Box sx={{ mt: 2 }}>
                            <WbSkeleton height={48} />
                        </Box>
                        <Box sx={{ mt: 1.5 }}>
                            <WbSkeleton height={48} />
                        </Box>
                        <Box sx={{ mt: 1 }}>
                            <WbSkeleton height={48} />
                        </Box>
                        <Box sx={{ mt: 1 }}>
                            <WbSkeleton height={56} />
                        </Box>
                        <Box sx={{ mt: 1 }}>
                            <WbSkeleton height={56} />
                        </Box>
                        <Box sx={{ mt: 1 }}>
                            <WbSkeleton height={56} />
                        </Box>
                        <Box data-loading-retry-slot="" sx={{ mt: 3, minHeight: 48, height: 48 }}>
                            {slowLoad ? (
                                <WbTonalButton
                                    onClick={() => {
                                        setPhase('loading');
                                        void load({ initial: true });
                                    }}
                                    sx={{ minHeight: 48, width: '100%' }}
                                >
                                    {HOST_COPY.retry}
                                </WbTonalButton>
                            ) : null}
                        </Box>
                    </Box>
                ) : null}

                {phase === 'unauthorized' || phase === 'error' ? (
                    <Box>
                        <Typography sx={{ fontWeight: 700, fontSize: '1.25rem' }}>
                            {phase === 'unauthorized' ? HOST_COPY.unauthorizedTitle : error || HOST_COPY.network}
                        </Typography>
                        {queryRejected || phase === 'unauthorized' ? (
                            <Typography sx={{ color: '#AEAEB2', mt: 1 }}>
                                {queryRejected ? HOST_COPY.queryRejected : HOST_COPY.unauthorizedHint}
                            </Typography>
                        ) : null}
                        {phase === 'unauthorized' ? (
                            <Box sx={{ mt: 2 }}>
                                <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{HOST_COPY.pasteHostLink}</Typography>
                                <Box
                                    component="input"
                                    value={pasteValue}
                                    aria-label={HOST_COPY.pasteHostLink}
                                    placeholder={HOST_COPY.pasteHostPlaceholder}
                                    onChange={(event) => setPasteValue(event.target.value)}
                                    sx={{
                                        width: '100%',
                                        minHeight: 48,
                                        bgcolor: 'transparent',
                                        color: '#F5F5F7',
                                        border: 'none',
                                        borderBottom: '1px solid #2C2C2E',
                                        outline: 'none',
                                        fontSize: 16,
                                    }}
                                />
                                <Box sx={{ mt: 2 }}>
                                    <WbTonalButton onClick={handlePasteOpen} sx={{ minHeight: 48, width: '100%' }}>
                                        {HOST_COPY.openPasted}
                                    </WbTonalButton>
                                </Box>
                            </Box>
                        ) : (
                            <Box sx={{ mt: 3 }}>
                                <WbTonalButton onClick={() => void load({ initial: true })} sx={{ minHeight: 48, width: '100%' }}>
                                    {HOST_COPY.retry}
                                </WbTonalButton>
                            </Box>
                        )}
                    </Box>
                ) : null}

                {phase === 'ready' && attendance ? (
                    <>
                        {(() => {
                            const kpiStrip = (
                                <Box
                                    data-host-kpi=""
                                    sx={{
                                        mt: expanded ? 0 : 1,
                                        display: 'grid',
                                        gridTemplateColumns: '1fr 1fr 1fr',
                                        bgcolor: '#1C1C1E',
                                        borderRadius: '16px',
                                        minHeight: 72,
                                        alignItems: 'center',
                                        px: 1,
                                    }}
                                >
                                    {[
                                        [HOST_COPY.joined, String(attendance.today.joined)],
                                        [HOST_COPY.completed, String(attendance.today.completed)],
                                        [HOST_COPY.week, weekPercent(attendance.week.completion_rate)],
                                    ].map(([label, value]) => (
                                        <Box
                                            key={label}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'baseline',
                                                justifyContent: 'center',
                                                gap: 0.75,
                                            }}
                                        >
                                            <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{label}</Typography>
                                            <Typography
                                                sx={{
                                                    color: '#F5F5F7',
                                                    fontSize: 24,
                                                    fontWeight: 700,
                                                    fontVariantNumeric: 'tabular-nums',
                                                    lineHeight: 1.2,
                                                }}
                                            >
                                                {value}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            );

                            const sessionButton = (
                                <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
                                    <WbTonalButton
                                        disabled={busy}
                                        onClick={() => {
                                            if (sessionLive) {
                                                setEndConfirmOpen(true);
                                                return;
                                            }
                                            void handleSession('start', sessionEnded);
                                        }}
                                        sx={{ minHeight: 48, minWidth: 96, px: 2 }}
                                    >
                                        {sessionLive
                                            ? HOST_COPY.endWorkout
                                            : sessionEnded
                                              ? HOST_COPY.restartWorkout
                                              : HOST_COPY.startWorkout}
                                    </WbTonalButton>
                                </Box>
                            );

                            const todayList = (
                                <Box sx={{ mt: 1 }} data-host-today="">
                                    {members.map((member) => (
                                        <Box
                                            key={member.participant_id}
                                            component="button"
                                            type="button"
                                            onClick={() => setAdjustTarget(member)}
                                            sx={{
                                                width: '100%',
                                                minHeight: 56,
                                                display: 'grid',
                                                gridTemplateColumns: '1fr auto',
                                                alignItems: 'center',
                                                gap: 1,
                                                bgcolor: 'transparent',
                                                border: 'none',
                                                borderBottom: '1px solid #2C2C2E',
                                                color: '#F5F5F7',
                                                px: 0,
                                                py: 1,
                                                cursor: 'pointer',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 700, ...KO_WRAP }}>{member.nickname}</Typography>
                                                <Typography sx={{ color: '#8B98A5', fontSize: 13, fontWeight: 400 }}>
                                                    {member.track ? TRACK_LABEL[member.track as TrackId] : HOST_COPY.absent}
                                                </Typography>
                                                {member.today === 'completed' && member.resultSeconds != null ? (
                                                    <Typography sx={{ color: '#AEAEB2', fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
                                                        {formatClock(member.resultSeconds)}
                                                    </Typography>
                                                ) : null}
                                            </Box>
                                            <Typography sx={{ color: statusColor(member.today), fontWeight: 700, minWidth: 56, textAlign: 'right' }}>
                                                {statusLabel(member.today, sessionWaiting)}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            );

                            const weekList = (
                                <Box sx={{ mt: 1 }} data-host-week="">
                                    {members.map((member) => {
                                        const weekCompleted = member.marks.filter((mark) => mark === 'completed').length;
                                        const weekJoined = member.marks.filter((mark) => mark === 'joined' || mark === 'completed').length;
                                        const weekRate = weekJoined ? Math.round((weekCompleted / weekJoined) * 100) : 0;
                                        return (
                                            <Box
                                                key={member.participant_id}
                                                sx={{
                                                    minHeight: 56,
                                                    display: 'grid',
                                                    gridTemplateColumns: '1fr auto',
                                                    alignItems: 'center',
                                                    gap: 1,
                                                    borderBottom: '1px solid #2C2C2E',
                                                    py: 1,
                                                }}
                                            >
                                                <Box sx={{ minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}>
                                                    <Typography title={member.nickname} data-week-nickname="" sx={WEEK_NICKNAME_SX}>
                                                        {member.nickname}
                                                    </Typography>
                                                    <Typography sx={{ color: '#8B98A5', fontSize: 13, fontWeight: 400 }}>
                                                        {HOST_COPY.weekCompleted} {weekCompleted} {HOST_COPY.week} {weekRate}%
                                                    </Typography>
                                                </Box>
                                                <WeekDots marks={member.marks} />
                                            </Box>
                                        );
                                    })}
                                    {attendance.absent_recent.length > 0 ? (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography sx={{ color: '#8B98A5', mb: 1, ...KO_WRAP }}>{HOST_COPY.absentList}</Typography>
                                            {attendance.absent_recent.map((row) => (
                                                <Box key={row.participant_id} sx={{ minHeight: 32 }}>
                                                    <Typography sx={{ color: '#AEAEB2', ...KO_WRAP }}>{row.nickname}</Typography>
                                                    <Typography sx={{ color: '#8B98A5', fontSize: 13, ...KO_WRAP }}>
                                                        {row.last_joined_date
                                                            ? `${HOST_COPY.lastJoined} ${row.last_joined_date}`
                                                            : HOST_COPY.neverJoined}
                                                    </Typography>
                                                </Box>
                                            ))}
                                        </Box>
                                    ) : null}
                                </Box>
                            );

                            const emptyState = (
                                <Box sx={{ mt: 8, textAlign: 'center' }}>
                                    <Typography sx={{ fontWeight: 700, fontSize: '1.15rem', ...KO_WRAP }}>{HOST_COPY.emptyTitle}</Typography>
                                    <Typography sx={{ color: '#8B98A5', mt: 1, ...KO_WRAP }}>{HOST_COPY.emptyHint}</Typography>
                                </Box>
                            );

                            const actionErrorSlot = (
                                <Box data-action-error-slot="" sx={{ minHeight: ACTION_ERROR_SLOT_HEIGHT, mt: 1 }}>
                                    {actionError ? (
                                        <Typography sx={{ color: '#F87171' }}>{actionError}</Typography>
                                    ) : null}
                                </Box>
                            );

                            const todayMain = (
                                <>
                                    {sessionButton}
                                    {actionErrorSlot}
                                    {empty ? emptyState : todayList}
                                    {duplicates.length > 1 ? (
                                        <Box sx={{ mt: 2 }}>
                                            <WbTonalButton onClick={() => setMergeOpen(true)} sx={{ minHeight: 48, width: '100%' }}>
                                                {HOST_COPY.mergeTitle}
                                            </WbTonalButton>
                                        </Box>
                                    ) : null}
                                </>
                            );

                            const weekSide = (
                                <>
                                    {kpiStrip}
                                    <Typography sx={{ color: '#AEAEB2', mt: 2, mb: 1, fontWeight: 600 }}>
                                        {HOST_COPY.weekOverview}
                                    </Typography>
                                    {empty ? null : weekList}
                                    {!empty ? extras : null}
                                    {!empty ? (
                                        <Box sx={{ mt: 2 }}>
                                            <WbTonalButton onClick={() => setSheetOpen(true)} sx={{ minHeight: 48, width: '100%' }}>
                                                {HOST_COPY.previewSummary}
                                            </WbTonalButton>
                                        </Box>
                                    ) : null}
                                </>
                            );

                            if (expanded) {
                                return (
                                    <Box sx={{ mt: 1 }}>
                                        <PlanASplit expanded main={todayMain} side={weekSide} />
                                    </Box>
                                );
                            }

                            return (
                                <>
                                    {kpiStrip}
                                    {sessionButton}
                                    <Box
                                        role="tablist"
                                        aria-label={HOST_COPY.tabToday}
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns: '1fr 1fr',
                                            height: 48,
                                            minHeight: 48,
                                            borderBottom: '1px solid #2C2C2E',
                                            mt: 1,
                                        }}
                                    >
                                        {([
                                            ['today', HOST_COPY.tabToday],
                                            ['week', HOST_COPY.tabWeek],
                                        ] as const).map(([id, label]) => {
                                            const activeTab = tab === id;
                                            return (
                                                <Box
                                                    key={id}
                                                    component="button"
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={activeTab}
                                                    onClick={() => setTab(id)}
                                                    sx={{
                                                        position: 'relative',
                                                        height: 48,
                                                        minHeight: 48,
                                                        bgcolor: 'transparent',
                                                        border: 'none',
                                                        color: activeTab ? '#F5F5F7' : '#8B98A5',
                                                        fontWeight: activeTab ? 700 : 400,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    {label}
                                                    {activeTab ? (
                                                        <Box
                                                            component="span"
                                                            aria-hidden
                                                            sx={{
                                                                position: 'absolute',
                                                                left: '50%',
                                                                bottom: 0,
                                                                transform: 'translateX(-50%)',
                                                                width: 44,
                                                                height: 3,
                                                                bgcolor: '#F5F5F7',
                                                            }}
                                                        />
                                                    ) : null}
                                                </Box>
                                            );
                                        })}
                                    </Box>
                                    {actionErrorSlot}
                                    {empty ? emptyState : tab === 'today' ? todayList : weekList}
                                    {duplicates.length > 1 ? (
                                        <Box sx={{ mt: 2 }}>
                                            <WbTonalButton onClick={() => setMergeOpen(true)} sx={{ minHeight: 48, width: '100%' }}>
                                                {HOST_COPY.mergeTitle}
                                            </WbTonalButton>
                                        </Box>
                                    ) : null}
                                    {!empty ? (
                                        <Box sx={{ mt: 2 }}>
                                            <WbTonalButton onClick={() => setSheetOpen(true)} sx={{ minHeight: 48, width: '100%' }}>
                                                {HOST_COPY.previewSummary}
                                            </WbTonalButton>
                                        </Box>
                                    ) : null}
                                    {shortViewport && !empty ? <Box sx={{ mt: 2 }}>{extras}</Box> : null}
                                </>
                            );
                        })()}

                        {fallbackText ? (
                            <Box sx={{ mt: 2 }}>
                                <Typography sx={{ color: '#AEAEB2', mb: 1 }}>{HOST_COPY.clipboardFallback}</Typography>
                                <Box
                                    component="textarea"
                                    readOnly
                                    value={fallbackText}
                                    sx={{
                                        width: '100%',
                                        minHeight: 96,
                                        bgcolor: '#0F0F11',
                                        color: '#F5F5F7',
                                        border: '1px solid #2C2C2E',
                                        p: 1.5,
                                        boxSizing: 'border-box',
                                    }}
                                />
                            </Box>
                        ) : null}
                    </>
                ) : null}
            </Box>

            {showFixedFooter ? (
                <Box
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
                    <Box sx={{ maxWidth: expanded ? 1120 : 560, mx: 'auto' }}>
                        {overlayOpen ? (
                            <WbTonalButton onClick={primaryCta.onClick} sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT, width: '100%' }}>
                                {primaryCta.label}
                            </WbTonalButton>
                        ) : (
                            <WbPrimaryButton onClick={primaryCta.onClick} sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}>
                                {primaryCta.label}
                            </WbPrimaryButton>
                        )}
                        {!empty && !expanded ? extras : null}
                    </Box>
                </Box>
            ) : null}

            {shortViewport && phase === 'ready' ? (
                <Box
                    sx={{
                        position: 'fixed',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        px: `${pad}px`,
                        pt: 1.5,
                        pb: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                        bgcolor: '#000000',
                    }}
                >
                    <Box sx={{ maxWidth: 560, mx: 'auto' }}>
                        {overlayOpen ? (
                            <WbTonalButton onClick={primaryCta.onClick} sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT, width: '100%' }}>
                                {primaryCta.label}
                            </WbTonalButton>
                        ) : (
                            <WbPrimaryButton onClick={primaryCta.onClick} sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}>
                                {primaryCta.label}
                            </WbPrimaryButton>
                        )}
                    </Box>
                </Box>
            ) : null}

            {sheetOpen && attendance ? (
                <Box
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.72)',
                        zIndex: 20,
                        display: 'flex',
                        alignItems: 'flex-end',
                    }}
                    onClick={() => setSheetOpen(false)}
                >
                    <Box
                        role="dialog"
                        aria-label={HOST_COPY.summaryTitle}
                        onClick={(event) => event.stopPropagation()}
                        sx={{
                            width: '100%',
                            bgcolor: '#1C1C1E',
                            borderRadius: '20px 20px 0 0',
                            px: `${pad}px`,
                            pt: 1.5,
                            pb: 'calc(16px + env(safe-area-inset-bottom, 0px))',
                            boxSizing: 'border-box',
                        }}
                    >
                        <Box sx={{ width: 36, height: 4, bgcolor: '#8B98A5', borderRadius: 2, mx: 'auto', mb: 1.5 }} />
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Typography sx={{ fontWeight: 700, fontSize: 18, ...KO_WRAP }}>{HOST_COPY.summaryTitle}</Typography>
                            <IconButton
                                aria-label={HOST_COPY.close}
                                onClick={() => setSheetOpen(false)}
                                sx={{ width: 48, height: 48, color: '#F5F5F7' }}
                            >
                                <CloseIcon />
                            </IconButton>
                        </Box>
                        <Box
                            sx={{
                                mt: 1,
                                bgcolor: '#0F0F11',
                                border: '1px solid #2C2C2E',
                                borderRadius: '12px',
                                p: 2,
                                whiteSpace: 'pre-wrap',
                                color: '#F5F5F7',
                            }}
                        >
                            {attendance.summary_text}
                        </Box>
                        <Box sx={{ mt: 2 }}>
                            <WbPrimaryButton
                                onClick={() => void copyValue('summary', attendance.summary_text)}
                                sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}
                            >
                                {copied === 'summary' ? HOST_COPY.copied : HOST_COPY.copyKakao}
                            </WbPrimaryButton>
                        </Box>
                        <Typography sx={{ color: '#8B98A5', textAlign: 'center', mt: 1, fontSize: 13 }}>
                            {HOST_COPY.copyKakaoHint}
                        </Typography>
                    </Box>
                </Box>
            ) : null}

            {fakeDoorOpen ? (
                <Box
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.72)',
                        zIndex: 21,
                        display: 'grid',
                        placeItems: 'center',
                        px: 2,
                    }}
                    onClick={() => setFakeDoorOpen(false)}
                >
                    <Box
                        role="dialog"
                        aria-label={HOST_COPY.fakeDoorTitle}
                        onClick={(event) => event.stopPropagation()}
                        sx={{ width: '100%', maxWidth: 400, bgcolor: '#1C1C1E', border: '1px solid #2C2C2E', p: 2 }}
                    >
                        <Typography sx={{ fontWeight: 700, ...KO_WRAP }}>{HOST_COPY.fakeDoorTitle}</Typography>
                        <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.fakeDoorBody}</Typography>
                        <Box sx={{ mt: 2 }}>
                            <WbTonalButton onClick={() => setFakeDoorOpen(false)} sx={{ minHeight: 48, width: '100%' }}>
                                {HOST_COPY.fakeDoorClose}
                            </WbTonalButton>
                        </Box>
                    </Box>
                </Box>
            ) : null}

            {mergeOpen ? (
                <Box
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.72)',
                        zIndex: 21,
                        display: 'grid',
                        placeItems: 'center',
                        px: 2,
                    }}
                    onClick={() => setMergeOpen(false)}
                >
                    <Box
                        role="dialog"
                        aria-label={HOST_COPY.mergeTitle}
                        onClick={(event) => event.stopPropagation()}
                        sx={{ width: '100%', maxWidth: 400, bgcolor: '#1C1C1E', border: '1px solid #2C2C2E', p: 2 }}
                    >
                        <Typography sx={{ fontWeight: 700, ...KO_WRAP }}>{HOST_COPY.mergeTitle}</Typography>
                        <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.mergeHint}</Typography>
                        <Typography sx={{ color: '#8B98A5', mt: 2, fontSize: 13 }}>{HOST_COPY.mergeSource}</Typography>
                        <Box
                            component="select"
                            aria-label={HOST_COPY.mergeSource}
                            value={mergeSource}
                            onChange={(event) => setMergeSource(event.target.value ? Number(event.target.value) : '')}
                            sx={{ width: '100%', minHeight: 48, bgcolor: '#0F0F11', color: '#F5F5F7', border: '1px solid #2C2C2E' }}
                        >
                            <option value="" disabled>
                                {HOST_COPY.mergePlaceholder}
                            </option>
                            {duplicates.map((member) => (
                                <option key={`s-${member.participant_id}`} value={member.participant_id}>
                                    {mergeOptionLabel(
                                        member.nickname,
                                        member.track ? TRACK_LABEL[member.track as TrackId] : HOST_COPY.absent,
                                        statusLabel(member.today, sessionWaiting),
                                        member.participant_id,
                                    )}
                                </option>
                            ))}
                        </Box>
                        <Typography sx={{ color: '#8B98A5', mt: 2, fontSize: 13 }}>{HOST_COPY.mergeTarget}</Typography>
                        <Box
                            component="select"
                            aria-label={HOST_COPY.mergeTarget}
                            value={mergeTarget}
                            onChange={(event) => setMergeTarget(event.target.value ? Number(event.target.value) : '')}
                            sx={{ width: '100%', minHeight: 48, bgcolor: '#0F0F11', color: '#F5F5F7', border: '1px solid #2C2C2E' }}
                        >
                            <option value="" disabled>
                                {HOST_COPY.mergePlaceholder}
                            </option>
                            {duplicates.map((member) => (
                                <option key={`t-${member.participant_id}`} value={member.participant_id}>
                                    {mergeOptionLabel(
                                        member.nickname,
                                        member.track ? TRACK_LABEL[member.track as TrackId] : HOST_COPY.absent,
                                        statusLabel(member.today, sessionWaiting),
                                        member.participant_id,
                                    )}
                                </option>
                            ))}
                        </Box>
                        <Box sx={{ mt: 2 }}>
                            <WbPrimaryButton disabled={busy} onClick={() => void handleMerge()} sx={{ minHeight: 48 }}>
                                {HOST_COPY.mergeCta}
                            </WbPrimaryButton>
                        </Box>
                    </Box>
                </Box>
            ) : null}

            {adjustTarget ? (
                <Box
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.72)',
                        zIndex: 21,
                        display: 'grid',
                        placeItems: 'center',
                        px: 2,
                    }}
                    onClick={() => setAdjustTarget(null)}
                >
                    <Box
                        role="dialog"
                        aria-label={`${HOST_COPY.adjustTitle} ${adjustTarget.nickname}`}
                        onClick={(event) => event.stopPropagation()}
                        sx={{ width: '100%', maxWidth: 400, bgcolor: '#1C1C1E', border: '1px solid #2C2C2E', p: 2, ...KO_WRAP }}
                    >
                        <Typography sx={{ fontWeight: 700, ...KO_WRAP }}>
                            {HOST_COPY.adjustTitle} {adjustTarget.nickname}
                        </Typography>
                        <Box sx={{ mt: 2, display: 'grid', gap: 1 }}>
                            <WbTonalButton onClick={() => void handleAdjust('joined')} sx={{ minHeight: 48 }}>
                                {HOST_COPY.adjustJoined}
                            </WbTonalButton>
                            <WbTonalButton onClick={() => void handleAdjust('completed')} sx={{ minHeight: 48 }}>
                                {HOST_COPY.adjustCompleted}
                            </WbTonalButton>
                            <WbTonalButton onClick={() => void handleAdjust('none')} sx={{ minHeight: 48 }}>
                                {HOST_COPY.adjustNone}
                            </WbTonalButton>
                            <WbTonalButton onClick={() => setAdjustTarget(null)} sx={{ minHeight: 48 }}>
                                {HOST_COPY.close}
                            </WbTonalButton>
                        </Box>
                    </Box>
                </Box>
            ) : null}

            {endConfirmOpen ? (
                <Box
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.72)',
                        zIndex: 22,
                        display: 'grid',
                        placeItems: 'center',
                        px: 2,
                    }}
                    onClick={() => setEndConfirmOpen(false)}
                >
                    <Box
                        role="dialog"
                        aria-label={HOST_COPY.endConfirmTitle}
                        onClick={(event) => event.stopPropagation()}
                        sx={{ width: '100%', maxWidth: 400, bgcolor: '#1C1C1E', border: '1px solid #2C2C2E', p: 2, ...KO_WRAP }}
                    >
                        <Typography sx={{ fontWeight: 700, ...KO_WRAP }}>{HOST_COPY.endConfirmTitle}</Typography>
                        <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.endConfirmBody}</Typography>
                        <Box sx={{ mt: 2, display: 'grid', gap: 1 }}>
                            <WbTonalButton onClick={() => setEndConfirmOpen(false)} sx={{ minHeight: 48, width: '100%' }}>
                                {HOST_COPY.cancel}
                            </WbTonalButton>
                            <WbPrimaryButton disabled={busy} onClick={() => void handleSession('end')} sx={{ minHeight: 48 }}>
                                {HOST_COPY.endConfirmCta}
                            </WbPrimaryButton>
                        </Box>
                    </Box>
                </Box>
            ) : null}
        </Box>
    );
}
