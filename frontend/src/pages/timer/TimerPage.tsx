import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { todayApi, exerciseApi } from '../../utils/api';
import type { DailyAssignment, ProgramExercise } from '../../types';
import { programIsForDay, seoulToday } from '../../lib/wodTitleDate';
import { formatClockPadded } from '../../lib/formatDisplay';
import { movesFromExercises, type WodMove } from '../../lib/wodMoves';
import { track } from '../../lib/analytics';
import { useWindowClass } from '../../hooks/useWindowClass';
import { horizontalPadding } from '../../lib/windowClass';
import { WbOutlineButton, WbPrimaryButton, WbTonalButton } from '../../components/wb/WbButtons';
import WbSkeleton from '../../components/wb/WbSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { useLocale } from '../../contexts/LocaleContext';
import { LANDING_SAMPLE_WOD } from '../../content/landingSample';
import { baseMovesFromWod, compactMeasure } from '../../lib/movementSwap';
import { assignmentDate, dayIndexForDate, poolWodFor, readStoredTrack } from '../../lib/wodPool';
import { readTimerSession, setTimerRunning } from '../../lib/todaySession';
import { TIMER_COPY } from '../../lib/timerCopy';

type TimerPhase = 'loading' | 'ready' | 'running' | 'paused' | 'saving' | 'done' | 'error' | 'empty';

function guestAssignment(): DailyAssignment {
    const day = seoulToday();
    const month = String(day.getMonth() + 1).padStart(2, '0');
    const date = String(day.getDate()).padStart(2, '0');
    const iso = `${day.getFullYear()}-${month}-${date}`;
    return {
        id: 0,
        user_id: 0,
        assignment_date: iso,
        program_id: 0,
        source: 'fallback',
        ai_rationale: null,
        intensity_hint: 'moderate',
        duration_estimate_minutes: LANDING_SAMPLE_WOD.minutes,
        refresh_count: 0,
        completed_at: null,
        skipped_at: null,
        feedback: {},
        program: {
            id: 0,
            title: LANDING_SAMPLE_WOD.title,
            difficulty: 'intermediate',
            workout_type: 'time_based',
            created_at: `${iso}T08:00:00`,
        },
    };
}

export default function TimerPage() {
    const navigate = useNavigate();
    const { user, ready } = useAuth();
    const { lang } = useLocale();
    const copy = TIMER_COPY[lang];
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const [assignment, setAssignment] = useState<DailyAssignment | null>(null);
    const [moves, setMoves] = useState<WodMove[]>([]);
    const [phase, setPhase] = useState<TimerPhase>('loading');
    const [error, setError] = useState<string | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const [round, setRound] = useState(1);
    const [savedSeconds, setSavedSeconds] = useState<number | null>(null);
    const intervalRef = useRef<number | null>(null);

    const durationSec = (assignment?.duration_estimate_minutes ?? 0) * 60;
    const remaining = durationSec > 0 ? Math.max(0, durationSec - elapsed) : elapsed;

    const clearTick = () => {
        if (intervalRef.current != null) {
            window.clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    };

    const load = useCallback(async () => {
        if (!ready) return;
        setPhase('loading');
        setError(null);
        const session = readTimerSession();
        const day = assignmentDate();
        const pool = poolWodFor(dayIndexForDate(day), session?.track ?? readStoredTrack());
        const poolMoves = session?.moves?.length
            ? session.moves
            : pool
                ? baseMovesFromWod(pool, session?.lang ?? lang)
                : [];

        if (!user) {
            const data = guestAssignment();
            if (pool) {
                data.duration_estimate_minutes = session?.durationMinutes ?? pool.durationMinutes;
                data.program = {
                    ...data.program!,
                    title: (session?.title ?? pool.title)[session?.lang ?? lang],
                };
            }
            setAssignment(data);
            setMoves(poolMoves.map((move) => ({ reps: compactMeasure(move.displayValue, session?.lang ?? lang), name: move.name[session?.lang ?? lang] })));
            setElapsed(0);
            setPhase(poolMoves.length > 0 || pool ? 'running' : 'empty');
            return;
        }
        try {
            const data = await todayApi.getToday();
            setAssignment(data);
            const prog = data.program;
            if (session?.moves?.length) {
                setMoves(session.moves.map((move) => ({
                    reps: compactMeasure(move.displayValue, session.lang),
                    name: move.name[session.lang],
                })));
                if (session.durationMinutes) {
                    data.duration_estimate_minutes = session.durationMinutes;
                }
                setPhase('running');
                setElapsed(0);
                return;
            }
            if (poolMoves.length > 0) {
                setMoves(poolMoves.map((move) => ({
                    reps: compactMeasure(move.displayValue, lang),
                    name: move.name[lang],
                })));
                setPhase('running');
                setElapsed(0);
                return;
            }
            if (!prog || !programIsForDay(prog, seoulToday()) || !data.program_id) {
                setPhase('empty');
                return;
            }
            try {
                const ex = await exerciseApi.getProgramExercises(data.program_id);
                setMoves(movesFromExercises(ex.exercises as ProgramExercise[]));
            } catch {
                setMoves([]);
            }
            setPhase('running');
            setElapsed(0);
        } catch (e: unknown) {
            if (poolMoves.length > 0) {
                setMoves(poolMoves.map((move) => ({
                    reps: compactMeasure(move.displayValue, lang),
                    name: move.name[lang],
                })));
                setPhase('running');
                setElapsed(0);
                return;
            }
            setError(e instanceof Error ? e.message : copy.loadError);
            setPhase('error');
        }
    }, [ready, user]);

    useEffect(() => {
        void load();
        return () => {
            clearTick();
            setTimerRunning(false);
        };
    }, [load]);

    useEffect(() => {
        setTimerRunning(phase === 'running');
    }, [phase]);

    useEffect(() => {
        if (phase !== 'running') {
            clearTick();
            return;
        }
        intervalRef.current = window.setInterval(() => {
            setElapsed((prev) => prev + 1);
        }, 1000);
        return () => clearTick();
    }, [phase]);

    const title = useMemo(() => {
        const session = readTimerSession();
        if (session?.title?.[lang]) return session.title[lang];
        const pool = poolWodFor(dayIndexForDate(assignmentDate()), readStoredTrack());
        if (pool?.title?.[lang]) return pool.title[lang];
        return copy.fallbackTitle;
    }, [copy.fallbackTitle, lang]);

    const complete = async () => {
        const seconds = Math.max(1, elapsed);
        setPhase('saving');
        if (!user) {
            track('workout_complete');
            setSavedSeconds(seconds);
            setPhase('done');
            return;
        }
        try {
            await todayApi.complete({ completion_time: seconds });
            track('workout_complete');
            setSavedSeconds(seconds);
            setPhase('done');
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : copy.saveError);
            setPhase('paused');
        }
    };

    const reset = () => {
        clearTick();
        setElapsed(0);
        setRound(1);
        setPhase('paused');
    };

    if (phase === 'loading') {
        return (
            <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', px: `${pad}px`, py: 2 }} aria-busy="true">
                <WbSkeleton height={56} />
                <Box sx={{ mt: 8, display: 'grid', placeItems: 'center' }}>
                    <WbSkeleton height={96} width={240} />
                    <Box sx={{ mt: 2 }}><WbSkeleton height={20} width={80} /></Box>
                </Box>
                <Box sx={{ mt: 6 }}><WbSkeleton height={88} radius={16} /></Box>
                <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                    <WbSkeleton height={48} />
                    <WbSkeleton height={48} />
                </Box>
                <Box sx={{ mt: 2 }}><WbSkeleton height={56} /></Box>
            </Box>
        );
    }

    if (phase === 'empty') {
        return (
            <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', px: `${pad}px`, py: 3 }}>
                <Typography sx={{ color: 'var(--wb-text)' }}>{copy.empty}</Typography>
                <WbPrimaryButton sx={{ mt: 2 }} onClick={() => navigate(user ? '/today' : '/')}>
                    {user ? copy.backToday : copy.home}
                </WbPrimaryButton>
            </Box>
        );
    }

    if (phase === 'done') {
        return (
            <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', px: `${pad}px`, py: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <CheckCircleOutlineIcon sx={{ color: 'var(--wb-success)' }} />
                    <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        {user ? copy.saved : copy.guestDone}
                    </Typography>
                </Box>
                <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '2rem' }}>
                    {formatClockPadded(savedSeconds ?? elapsed)}
                </Typography>
                <Typography sx={{ color: 'var(--wb-text-secondary)', mt: 1 }}>
                    {copy.roundsDone(round)}
                </Typography>
                {user ? (
                    <WbPrimaryButton sx={{ mt: 3 }} onClick={() => navigate('/history')}>
                        {copy.history}
                    </WbPrimaryButton>
                ) : (
                    <>
                        <WbPrimaryButton sx={{ mt: 3 }} onClick={() => navigate('/login')}>
                            {copy.loginToSave}
                        </WbPrimaryButton>
                        <WbTonalButton fullWidth sx={{ mt: 1.5 }} onClick={() => navigate('/')}>
                            {copy.home}
                        </WbTonalButton>
                    </>
                )}
            </Box>
        );
    }

    const running = phase === 'running';
    const paused = phase === 'paused' || phase === 'saving';

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', color: 'var(--wb-text)' }}>
            <Box
                sx={{
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    px: 1,
                    borderBottom: '1px solid var(--wb-border-subtle)',
                }}
            >
                <IconButton aria-label={copy.close} onClick={() => navigate(user ? '/today' : '/')} sx={{ color: 'var(--wb-text)' }}>
                    <CloseIcon />
                </IconButton>
                <Typography sx={{ flex: 1, textAlign: 'center', fontWeight: 700 }}>{title}</Typography>
                <IconButton aria-label={copy.sound} sx={{ color: 'var(--wb-text)' }}>
                    <VolumeUpOutlinedIcon />
                </IconButton>
            </Box>

            <Box
                sx={{
                    display: expanded ? 'grid' : 'block',
                    gridTemplateColumns: expanded ? '2fr 1fr' : undefined,
                    minHeight: 'calc(100vh - 56px)',
                }}
            >
                <Box sx={{ px: `${pad}px`, py: 4, textAlign: 'center' }}>
                    {error ? (
                        <Box sx={{ mb: 2, textAlign: 'left' }}>
                            <Typography sx={{ color: 'var(--wb-error)' }}>{error}</Typography>
                            <WbOutlineButton onClick={() => void load()} sx={{ mt: 1 }}>{copy.retry}</WbOutlineButton>
                        </Box>
                    ) : null}
                    <Typography sx={{ color: 'var(--wb-text-secondary)' }}>
                        {durationSec > 0 ? copy.remaining : copy.elapsed}
                    </Typography>
                    <Typography
                        sx={{
                            mt: 1,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            fontSize: expanded ? 160 : 96,
                            lineHeight: 1,
                            letterSpacing: '-0.04em',
                        }}
                    >
                        {formatClockPadded(remaining)}
                    </Typography>
                    <Typography sx={{ mt: 1.5, color: 'var(--wb-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                        {copy.round(round)}
                    </Typography>

                    {moves.length > 0 ? (
                        <Box
                            sx={{
                                mt: 4,
                                bgcolor: 'var(--wb-surface)',
                                borderRadius: '16px',
                                display: 'grid',
                                gridTemplateColumns: `repeat(${Math.min(moves.length, 4)}, 1fr)`,
                                p: 1.5,
                            }}
                        >
                            {moves.slice(0, 4).map((move) => (
                                <Box key={move.name} sx={{ px: 0.5 }}>
                                    <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                        {move.reps}
                                    </Typography>
                                    <Typography
                                        sx={{
                                            color: 'var(--wb-text-secondary)',
                                            fontSize: '0.72rem',
                                            wordBreak: 'keep-all',
                                            overflowWrap: 'normal',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            lineHeight: 1.25,
                                        }}
                                    >
                                        {move.name}
                                    </Typography>
                                </Box>
                            ))}
                        </Box>
                    ) : null}

                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 3 }}>
                        {running ? (
                            <WbTonalButton startIcon={<PauseIcon />} onClick={() => setPhase('paused')}>
                                {copy.pause}
                            </WbTonalButton>
                        ) : (
                            <WbTonalButton startIcon={<RefreshIcon />} onClick={reset}>
                                {copy.reset}
                            </WbTonalButton>
                        )}
                        {paused ? (
                            <WbTonalButton startIcon={<PlayArrowIcon />} onClick={() => setPhase('running')}>
                                {copy.resume}
                            </WbTonalButton>
                        ) : (
                            <WbTonalButton startIcon={<AddIcon />} onClick={() => setRound((n) => n + 1)}>
                                {copy.addRound}
                            </WbTonalButton>
                        )}
                    </Box>
                    <WbPrimaryButton sx={{ mt: 1.5 }} onClick={() => void complete()} disabled={phase === 'saving'}>
                        {copy.finish}
                    </WbPrimaryButton>
                </Box>
                {expanded ? (
                    <Box sx={{ px: `${pad}px`, py: 4, borderLeft: '1px solid var(--wb-border-subtle)', textAlign: 'left' }}>
                        <Typography sx={{ fontWeight: 700, mb: 1.5 }}>{copy.movements}</Typography>
                        {moves.map((move) => (
                            <Box key={move.name} sx={{ display: 'flex', gap: 2, py: 1, borderBottom: '1px solid var(--wb-border-subtle)' }}>
                                <Typography sx={{ width: 72, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{move.reps}</Typography>
                                <Typography sx={{ wordBreak: 'keep-all' }}>{move.name}</Typography>
                            </Box>
                        ))}
                        <Typography sx={{ fontWeight: 700, mt: 3, mb: 1 }}>{copy.splits}</Typography>
                        <Typography sx={{ color: 'var(--wb-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                            {copy.round(round)}
                        </Typography>
                    </Box>
                ) : null}
            </Box>
        </Box>
    );
}
