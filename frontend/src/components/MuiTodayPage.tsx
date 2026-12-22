import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { DailyAssignment, WorkoutRecord } from '../types';
import { personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import XaiTransferConsentDialog from '@burnfat/components/XaiTransferConsentDialog';
import {
    clearXaiTransferConsent,
    hasXaiTransferConsent,
    saveXaiTransferConsent,
} from '@burnfat/lib/xaiTransferConsent';
import { calendarWeek, currentStreak, recentRecords } from '../lib/workoutProgress';
import { formatClock, formatShortDate } from '../lib/formatDisplay';
import { track } from '../lib/analytics';
import { useWindowClass } from '../hooks/useWindowClass';
import { horizontalPadding } from '../lib/windowClass';
import { WbOutlineButton, WbPrimaryButton } from './wb/WbButtons';
import WbSkeleton from './wb/WbSkeleton';
import WeekStrip from './today/WeekStrip';
import TrackSegment from './today/TrackSegment';
import MovementRow from './today/MovementRow';
import MovementSheet from './today/MovementSheet';
import { useLocale } from '../contexts/LocaleContext';
import { getMovement } from '../lib/catalog';
import type { ActiveMove, MovementSwap, TrackId } from '../lib/catalogTypes';
import {
    applyStoredSwaps,
    baseMovesFromWod,
    persistSwaps,
    readStoredSwaps,
    relocalizeMoves,
    swapMove,
} from '../lib/movementSwap';
import {
    assignmentDate,
    dateKey,
    dayIndexForDate,
    persistDayOffset,
    persistTrack,
    poolWodFor,
    wodIdFor,
    readDayOffset,
    readStoredTrack,
    wrapDayIndex,
} from '../lib/wodPool';
import { isTimerRunning, writeTimerSession } from '../lib/todaySession';

interface MuiTodayPageProps {
    goPreferences: () => void;
}

const TODAY_CACHE_KEY = 'wb-today-cache';
const POOL_CACHE_KEY = 'wb-pool-cache';

function readCache(): DailyAssignment | null {
    try {
        const raw = sessionStorage.getItem(TODAY_CACHE_KEY);
        return raw ? (JSON.parse(raw) as DailyAssignment) : null;
    } catch {
        return null;
    }
}

function writeCache(value: DailyAssignment | null): void {
    try {
        if (value) sessionStorage.setItem(TODAY_CACHE_KEY, JSON.stringify(value));
    } catch {
        /* ignore quota */
    }
}

function writePoolCache(payload: unknown): void {
    try {
        localStorage.setItem(POOL_CACHE_KEY, JSON.stringify(payload));
    } catch {
        /* ignore */
    }
}

const MuiTodayPage: React.FC<MuiTodayPageProps> = () => {
    const navigate = useNavigate();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const { lang, copy } = useLocale();
    const [assignment, setAssignment] = useState<DailyAssignment | null>(() => readCache());
    const [busy, setBusy] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [consentOpen, setConsentOpen] = useState(false);
    const [xaiOn, setXaiOn] = useState(hasXaiTransferConsent);
    const [records, setRecords] = useState<WorkoutRecord[]>([]);
    const [trackId, setTrackId] = useState<TrackId>(() => readStoredTrack());
    const [offset, setOffset] = useState(0);
    const [moves, setMoves] = useState<ActiveMove[]>([]);
    const [openSlot, setOpenSlot] = useState<number | null>(null);
    const [swapNotice, setSwapNotice] = useState<{ fromId: string; toId: string } | null>(null);
    const [timerLocked, setTimerLocked] = useState(() => isTimerRunning());

    const day = assignmentDate();
    const dayKey = dateKey(day);
    const dayIndex = wrapDayIndex(dayIndexForDate(day) + offset);
    const wod = poolWodFor(dayIndex, trackId);

    const load = useCallback(async () => {
        setBusy(true);
        setError(null);
        try {
            const data = await todayApi.getToday();
            setAssignment(data);
            writeCache(data);
        } catch {
            setError(copy.errorCached);
            setAssignment((prev) => prev ?? readCache());
        } finally {
            setBusy(false);
        }
    }, [copy.errorCached]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        setOffset(readDayOffset(day));
    }, [dayKey]);

    useEffect(() => {
        const syncLock = () => setTimerLocked(isTimerRunning());
        syncLock();
        window.addEventListener('focus', syncLock);
        return () => window.removeEventListener('focus', syncLock);
    }, []);

    useEffect(() => {
        if (!wod) {
            setMoves([]);
            return;
        }
        const base = baseMovesFromWod(wod, lang);
        const stored = readStoredSwaps(dayKey, trackId, wodIdFor(wod));
        setMoves(applyStoredSwaps(base, stored, lang));
        writePoolCache({ dayKey, trackId, dayIndex, wod });
    }, [wod, lang, dayKey, trackId, dayIndex]);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const recordData = await workoutRecordsApi.getUserRecords();
                if (!cancelled) setRecords(recordData.records ?? []);
            } catch {
                if (!cancelled) setRecords([]);
            }
            try {
                await personalStatsApi.getStats();
            } catch {
                /* 통계 실패는 오늘 화면을 막지 않는다 */
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleTrack = (next: TrackId) => {
        persistTrack(next);
        setTrackId(next);
        setSwapNotice(null);
        setOpenSlot(null);
        track('track_switch');
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            const data = await todayApi.refresh();
            setAssignment(data);
            writeCache(data);
        } catch {
            setError(copy.errorCached);
        } finally {
            const next = offset + 1;
            setOffset(next);
            persistDayOffset(day, next);
            setSwapNotice(null);
            setOpenSlot(null);
            setRefreshing(false);
        }
    };

    const handleSkip = async () => {
        try {
            const res = await todayApi.skip();
            setAssignment(res.assignment);
            writeCache(res.assignment);
        } catch {
            setError(copy.errorCached);
        }
    };

    const persistAndGoTimer = () => {
        if (!wod) return;
        writeTimerSession({
            dateKey: dayKey,
            track: trackId,
            lang,
            title: wod.title,
            durationMinutes: wod.durationMinutes,
            moves,
        });
        navigate('/timer');
    };

    const handleStart = () => {
        track('start_today_wod');
        persistAndGoTimer();
    };

    const handleCrew = () => {
        track('crew_room_open');
        persistAndGoTimer();
    };

    const handleSwap = (swap: MovementSwap) => {
        if (openSlot == null || timerLocked) return;
        const current = moves.find((move) => move.slot === openSlot);
        const target = getMovement(swap.targetId);
        if (!current || !target) return;
        const next = swapMove(moves, openSlot, swap, lang);
        setMoves(next);
        if (wod) persistSwaps(dayKey, trackId, wodIdFor(wod), next);
        setSwapNotice({ fromId: current.movementId, toId: target.id });
        setOpenSlot(null);
        track('movement_swap');
    };

    const localizedMoves = useMemo(() => {
        if (!wod) return moves;
        return relocalizeMoves(moves, wod, lang);
    }, [moves, wod, lang]);

    const today = day;
    const days = calendarWeek(records, today);
    const activeDays = days.filter((item) => item.count > 0).length;
    const streak = currentStreak(records, today);
    const recent = recentRecords(records, 4);
    const completed = !!assignment?.completed_at;
    const skipped = !!assignment?.skipped_at;

    const header = (
        <Box
            sx={{
                mb: expanded ? 2 : 1,
                '@media (max-height: 640px)': { mb: 0 },
            }}
        >
            <Typography
                sx={{
                    color: 'var(--wb-text-secondary)',
                    fontWeight: 600,
                    wordBreak: 'keep-all',
                    '@media (max-height: 640px)': { fontSize: '0.8rem', lineHeight: 1.2 },
                }}
            >
                {copy.dateLine(today)}
            </Typography>
            <Typography
                variant="h3"
                component="h1"
                sx={{
                    fontWeight: 700,
                    mt: 0.25,
                    color: 'var(--wb-text)',
                    fontSize: expanded ? undefined : '1.75rem',
                    wordBreak: 'keep-all',
                    '@media (max-height: 640px)': { fontSize: '1.35rem', mt: 0, lineHeight: 1.15 },
                }}
            >
                {copy.todayWorkout}
            </Typography>
            <Typography
                component={RouterLink}
                to="/host/new"
                sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 44,
                    mt: 0.5,
                    color: 'var(--wb-text)',
                    textDecoration: 'none',
                    fontWeight: 600,
                    wordBreak: 'keep-all',
                    '@media (max-height: 640px)': { mt: 0 },
                }}
            >
                {lang === 'en' ? 'Crew room' : '크루 방'}
            </Typography>
        </Box>
    );

    const streakCard = (
        <Box
            sx={{
                bgcolor: 'var(--wb-surface)',
                borderRadius: '16px',
                p: expanded ? 2 : 1.5,
                '@media (max-height: 640px)': { p: 1 },
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: expanded ? 'column' : 'row',
                    justifyContent: 'space-between',
                    gap: 1,
                    alignItems: expanded ? 'stretch' : 'center',
                }}
            >
                <Box sx={{ flexShrink: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
                        {copy.streak(streak)}
                    </Typography>
                    <Typography sx={{ color: 'var(--wb-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {copy.weekCount(activeDays)}
                    </Typography>
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <WeekStrip days={days} labels={copy.weekdays} />
                </Box>
            </Box>
        </Box>
    );

    const crewRow = (
        <Button
            onClick={handleCrew}
            sx={{
                mt: expanded ? 2 : 1,
                width: '100%',
                justifyContent: 'flex-start',
                textAlign: 'left',
                bgcolor: expanded ? 'transparent' : 'var(--wb-surface)',
                borderRadius: '16px',
                px: 2,
                py: 1.5,
                minHeight: 64,
                color: 'var(--wb-text)',
                wordBreak: 'keep-all',
                '@media (max-height: 640px)': { mt: 0.75, py: 1, minHeight: 56 },
            }}
        >
            <GroupsOutlinedIcon sx={{ mr: 1.5, color: 'var(--wb-text)' }} />
            <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 700, wordBreak: 'keep-all' }}>{copy.crew}</Typography>
                <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem', wordBreak: 'keep-all' }}>
                    {copy.crewSub}
                </Typography>
            </Box>
            <ChevronRightIcon />
        </Button>
    );

    const rows = [0, 1, 2, 3].map((slot) => localizedMoves.find((move) => move.slot === slot) ?? null);
    const openMove = openSlot == null ? undefined : localizedMoves.find((move) => move.slot === openSlot);
    const openMovement = openMove ? getMovement(openMove.movementId) : undefined;
    const swappedFrom = swapNotice ? getMovement(swapNotice.fromId) : undefined;
    const swappedTo = swapNotice ? getMovement(swapNotice.toId) : undefined;
    const status = swappedFrom && swappedTo
        ? copy.swappedStatus(swappedFrom.name[lang], swappedTo.name[lang])
        : null;

    if (busy) {
        return (
            <Box className="wb-today-page" sx={{ px: `${pad}px`, py: 2 }} aria-busy="true" aria-label={copy.loading}>
                {header}
                <WbSkeleton height={50} radius={12} />
                <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2, mt: 1.5 }}>
                    <WbSkeleton height={24} width="70%" />
                    <Box sx={{ mt: 1 }}><WbSkeleton height={32} width="50%" /></Box>
                    <Box sx={{ mt: 1, height: 192 }}>
                        <WbSkeleton height={48} radius={0} />
                        <WbSkeleton height={48} radius={0} />
                        <WbSkeleton height={48} radius={0} />
                        <WbSkeleton height={48} radius={0} />
                    </Box>
                    <Box sx={{ mt: 2 }}><WbSkeleton height={56} radius={12} /></Box>
                    <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
                        <WbSkeleton height={48} />
                        <WbSkeleton height={48} />
                    </Box>
                </Box>
                <Box sx={{ mt: 1.5 }}><WbSkeleton height={88} radius={16} /></Box>
            </Box>
        );
    }

    const wodCard = (
        <Box
            data-today-wod-card=""
            sx={{
                bgcolor: 'var(--wb-surface)',
                borderRadius: '16px',
                p: expanded ? 2 : 1.5,
                '@media (max-height: 640px)': { px: 1, pt: 0.5, pb: 0.75 },
            }}
        >
            {error ? (
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ color: 'var(--wb-error)' }}>{copy.errorCached}</Typography>
                    <WbOutlineButton onClick={() => void load()} sx={{ mt: 1 }}>
                        {copy.retry}
                    </WbOutlineButton>
                </Box>
            ) : null}

            {status ? (
                <Typography sx={{ color: 'var(--wb-text-secondary)', mb: 1, minHeight: 24 }}>{status}</Typography>
            ) : null}

            {!wod ? (
                <>
                    <Typography sx={{ color: 'var(--wb-text)' }}>{copy.empty}</Typography>
                    <WbPrimaryButton onClick={() => navigate('/history')} sx={{ mt: 2 }}>
                        {copy.emptyCta}
                    </WbPrimaryButton>
                </>
            ) : (
                <>
                    <Typography
                        sx={{
                            color: 'var(--wb-text-secondary)',
                            fontWeight: 600,
                            lineHeight: 1.35,
                            whiteSpace: 'normal',
                            wordBreak: 'keep-all',
                            overflowWrap: 'break-word',
                            '@media (max-height: 640px)': { fontSize: '0.8rem', lineHeight: 1.2 },
                        }}
                    >
                        {wod.metaLine[lang]}
                    </Typography>
                    <Typography
                        variant="h4"
                        sx={{
                            mt: 1,
                            mb: 1,
                            fontWeight: 700,
                            height: 32,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            '@media (max-height: 640px)': { mt: 0.25, mb: 0.25, height: 24, fontSize: '1.1rem' },
                        }}
                    >
                        {wod.title[lang]}
                    </Typography>
                    <Box sx={{ height: 192, '@media (max-height: 640px)': { height: 176 } }}>
                        {rows.map((move, slot) => (
                            <MovementRow
                                key={slot}
                                move={move}
                                lang={lang}
                                swapBadge={copy.swapBadge}
                                locked={timerLocked}
                                onOpen={(next) => {
                                    if (!timerLocked) {
                                        setOpenSlot(next);
                                        track('movement_row_tap');
                                    }
                                }}
                            />
                        ))}
                    </Box>

                    {completed ? (
                        <Box sx={{ mt: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                                <CheckCircleOutlineIcon sx={{ color: 'var(--wb-success)' }} />
                                <Typography sx={{ fontWeight: 700 }}>{copy.done}</Typography>
                            </Box>
                            <WbPrimaryButton onClick={() => navigate('/history')}>
                                {copy.history}
                            </WbPrimaryButton>
                        </Box>
                    ) : (
                        <>
                            <WbPrimaryButton
                                startIcon={<PlayArrowIcon />}
                                onClick={handleStart}
                                data-today-start=""
                                sx={{
                                    mt: 2,
                                    '@media (max-height: 640px)': { mt: 0.25, minHeight: 48 },
                                }}
                            >
                                {copy.start}
                            </WbPrimaryButton>
                            <Box sx={{ display: 'flex', justifyContent: 'space-around', mt: 1 }}>
                                <Button
                                    startIcon={<RefreshIcon />}
                                    onClick={() => void handleRefresh()}
                                    disabled={refreshing}
                                    sx={{ color: 'var(--wb-text-secondary)', minHeight: 48 }}
                                >
                                    {refreshing ? copy.loading : copy.another}
                                </Button>
                                <Button
                                    startIcon={<SkipNextIcon />}
                                    onClick={() => void handleSkip()}
                                    disabled={skipped}
                                    sx={{ color: 'var(--wb-text-secondary)', minHeight: 48 }}
                                >
                                    {copy.skip}
                                </Button>
                            </Box>
                        </>
                    )}
                </>
            )}
        </Box>
    );

    return (
        <Box
            className="wb-today-page"
            sx={{
                display: expanded ? 'grid' : 'block',
                gridTemplateColumns: expanded ? '2fr 1fr' : undefined,
                minHeight: expanded ? 'calc(100vh - 0px)' : undefined,
                pb: expanded ? 3 : 'var(--wb-today-tab-clearance)',
                overflowX: 'hidden',
            }}
        >
            <Box
                sx={{
                    px: `${pad}px`,
                    py: expanded ? 2 : 1,
                    '@media (max-height: 640px)': { py: 0 },
                }}
            >
                {header}
                <TrackSegment track={trackId} copy={copy} onChange={handleTrack} />
                {wodCard}
                {!expanded ? (
                    <Box sx={{ mt: 1, '@media (max-height: 640px)': { mt: 0.75 } }}>
                        {streakCard}
                        {crewRow}
                        <Button
                            variant="text"
                            onClick={() => {
                                if (xaiOn) {
                                    clearXaiTransferConsent();
                                    setXaiOn(false);
                                    return;
                                }
                                setConsentOpen(true);
                            }}
                            sx={{ mt: 0.5, px: 0, minHeight: 44, color: 'var(--wb-text-tertiary)' }}
                        >
                            {xaiOn ? copy.aiWithdraw : copy.aiConsent}
                        </Button>
                    </Box>
                ) : (
                    <Button
                        variant="text"
                        onClick={() => {
                            if (xaiOn) {
                                clearXaiTransferConsent();
                                setXaiOn(false);
                                return;
                            }
                            setConsentOpen(true);
                        }}
                        sx={{ mt: 1, px: 0, minHeight: 44, color: 'var(--wb-text-tertiary)' }}
                    >
                        {xaiOn ? copy.aiWithdraw : copy.aiConsent}
                    </Button>
                )}
            </Box>
            {expanded ? (
                <Box
                    sx={{
                        px: `${pad}px`,
                        py: 2,
                        borderLeft: '1px solid var(--wb-border-subtle)',
                    }}
                >
                    {streakCard}
                    {crewRow}
                    <Box sx={{ mt: 3 }}>
                        {recent.map((record) => (
                            <Box
                                key={record.id}
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    py: 1.25,
                                    borderBottom: '1px solid var(--wb-border-subtle)',
                                }}
                            >
                                <Box>
                                    <Typography sx={{ fontWeight: 700 }}>{record.program_title || copy.todayWorkout}</Typography>
                                    <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem' }}>
                                        {formatShortDate(record.completed_at)}
                                    </Typography>
                                </Box>
                                <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                    {formatClock(record.completion_time ?? 0)}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                </Box>
            ) : null}
            {openMovement && !timerLocked ? (
                <MovementSheet
                    movement={openMovement}
                    lang={lang}
                    copy={copy}
                    windowClass={windowClass}
                    onClose={() => setOpenSlot(null)}
                    onSwap={handleSwap}
                    currentMovementIds={localizedMoves.map((move) => move.movementId)}
                />
            ) : null}
            <XaiTransferConsentDialog
                open={consentOpen}
                onClose={() => setConsentOpen(false)}
                onAgree={() => {
                    saveXaiTransferConsent();
                    setXaiOn(true);
                    setConsentOpen(false);
                    void load();
                }}
            />
        </Box>
    );
};

export default MuiTodayPage;
