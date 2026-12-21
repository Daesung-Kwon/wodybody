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
import { LANDING_SAMPLE_WOD } from '../../content/landingSample';
import { resolveInitialLang } from '../../lib/locale';
import { baseMovesFromWod, compactMeasure } from '../../lib/movementSwap';
import { assignmentDate, dayIndexForDate, poolWodFor, readStoredTrack } from '../../lib/wodPool';
import { readTimerSession, setTimerRunning } from '../../lib/todaySession';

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
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const [assignment, setAssignment] = useState<DailyAssignment | null>(null);
    const [moves, setMoves] = useState<WodMove[]>([]);
    const lang = resolveInitialLang();
    const [phase, setPhase] = useState<TimerPhase>('loading');
    const [error, setError] = useState<string | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const [round, setRound] = useState(1);
    const [savedSeconds, setSavedSeconds] = useState<number | null>(null);
    const intervalRef = useRef<number | null>(null);

    const durationSec = (assignment?.duration_estimate_minutes ?? 0) * 60;
    const remaining = durationSec > 0 ? Math.max(0, durationSec - elapsed) : elapsed;
    const program = assignment?.program;
    const visible = program && programIsForDay(program, seoulToday()) ? program : null;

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
            setError(e instanceof Error ? e.message : '타이머를 불러오지 못했습니다');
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
        if (!visible) return '타이머';
        const session = readTimerSession();
        if (session?.title) return session.title[session.lang];
        const pool = poolWodFor(dayIndexForDate(assignmentDate()), readStoredTrack());
        if (pool) return pool.title[lang];
        return visible.title;
    }, [lang, visible]);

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
            setError(e instanceof Error ? e.message : '완료 기록에 실패했습니다');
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
                <Typography sx={{ color: 'var(--wb-text)' }}>오늘 등록된 WOD가 없습니다</Typography>
                <WbPrimaryButton sx={{ mt: 2 }} onClick={() => navigate(user ? '/today' : '/')}>
                    {user ? '오늘로 돌아가기' : '홈으로'}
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
                        {user ? '기록이 저장되었습니다' : '기록이 완료되었습니다'}
                    </Typography>
                </Box>
                <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '2rem' }}>
                    {formatClockPadded(savedSeconds ?? elapsed)}
                </Typography>
                <Typography sx={{ color: 'var(--wb-text-secondary)', mt: 1 }}>
                    {round}라운드
                </Typography>
                {user ? (
                    <WbPrimaryButton sx={{ mt: 3 }} onClick={() => navigate('/history')}>
                        기록 보기
                    </WbPrimaryButton>
                ) : (
                    <>
                        <WbPrimaryButton sx={{ mt: 3 }} onClick={() => navigate('/login')}>
                            로그인해서 저장
                        </WbPrimaryButton>
                        <WbTonalButton fullWidth sx={{ mt: 1.5 }} onClick={() => navigate('/')}>
                            홈으로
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
                <IconButton aria-label="닫기" onClick={() => navigate(user ? '/today' : '/')} sx={{ color: 'var(--wb-text)' }}>
                    <CloseIcon />
                </IconButton>
                <Typography sx={{ flex: 1, textAlign: 'center', fontWeight: 700 }}>{title}</Typography>
                <IconButton aria-label="소리" sx={{ color: 'var(--wb-text)' }}>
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
                            <WbOutlineButton onClick={() => void load()} sx={{ mt: 1 }}>다시 시도</WbOutlineButton>
                        </Box>
                    ) : null}
                    <Typography sx={{ color: 'var(--wb-text-secondary)' }}>
                        {durationSec > 0 ? '남은 시간' : '경과 시간'}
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
                        라운드 {round}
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
                                일시정지
                            </WbTonalButton>
                        ) : (
                            <WbTonalButton startIcon={<RefreshIcon />} onClick={reset}>
                                리셋
                            </WbTonalButton>
                        )}
                        {paused ? (
                            <WbTonalButton startIcon={<PlayArrowIcon />} onClick={() => setPhase('running')}>
                                계속하기
                            </WbTonalButton>
                        ) : (
                            <WbTonalButton startIcon={<AddIcon />} onClick={() => setRound((n) => n + 1)}>
                                라운드 +1
                            </WbTonalButton>
                        )}
                    </Box>
                    <WbPrimaryButton sx={{ mt: 1.5 }} onClick={() => void complete()} disabled={phase === 'saving'}>
                        운동 완료
                    </WbPrimaryButton>
                </Box>
                {expanded ? (
                    <Box sx={{ px: `${pad}px`, py: 4, borderLeft: '1px solid var(--wb-border-subtle)', textAlign: 'left' }}>
                        <Typography sx={{ fontWeight: 700, mb: 1.5 }}>동작</Typography>
                        {moves.map((move) => (
                            <Box key={move.name} sx={{ display: 'flex', gap: 2, py: 1, borderBottom: '1px solid var(--wb-border-subtle)' }}>
                                <Typography sx={{ width: 72, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{move.reps}</Typography>
                                <Typography sx={{ wordBreak: 'keep-all' }}>{move.name}</Typography>
                            </Box>
                        ))}
                        <Typography sx={{ fontWeight: 700, mt: 3, mb: 1 }}>구간 기록</Typography>
                        <Typography sx={{ color: 'var(--wb-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                            라운드 {round}
                        </Typography>
                    </Box>
                ) : null}
            </Box>
        </Box>
    );
}
