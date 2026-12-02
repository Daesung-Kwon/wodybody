import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, Button, Stack,
    CircularProgress, Alert,
} from './common/MuiComponents';
import {
    PlayArrow as PlayArrowIcon,
    Refresh as RefreshIcon,
    SkipNext as SkipNextIcon,
} from '@mui/icons-material';
import { DailyAssignment, WorkoutRecord } from '../types';
import { personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import MuiWorkoutTimer from './MuiWorkoutTimer';
import XaiTransferConsentDialog from '@burnfat/components/XaiTransferConsentDialog';
import {
    clearXaiTransferConsent,
    hasXaiTransferConsent,
    saveXaiTransferConsent,
} from '@burnfat/lib/xaiTransferConsent';
import { currentStreak, recentRecords, weekStrip } from '../lib/workoutProgress';

interface MuiTodayPageProps {
    goPreferences: () => void;
}

const formatDate = (iso?: string | null): string => {
    if (!iso) return '';
    try {
        const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
        const d = dateOnly
            ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
            : new Date(iso);
        return d.toLocaleDateString('ko-KR', {
            year: 'numeric', month: 'long', day: 'numeric', weekday: 'short',
        });
    } catch {
        return iso;
    }
};

const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
};

const sourceLabel = (source?: string | null): string | null => {
    if (source === 'ai_grok') return 'AI 추천';
    if (source === 'fallback') return '후보에서 선택';
    if (source) return '직접 선택';
    return null;
};

const MuiTodayPage: React.FC<MuiTodayPageProps> = ({ goPreferences }) => {
    const navigate = useNavigate();
    const [assignment, setAssignment] = useState<DailyAssignment | null>(null);
    const [busy, setBusy] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [timerOpen, setTimerOpen] = useState<boolean>(false);
    const [consentOpen, setConsentOpen] = useState(false);
    const [xaiOn, setXaiOn] = useState(hasXaiTransferConsent);
    const [records, setRecords] = useState<WorkoutRecord[]>([]);
    const [totalWorkouts, setTotalWorkouts] = useState<number | null>(null);

    const load = useCallback(async () => {
        setBusy(true);
        setError(null);
        try {
            const data = await todayApi.getToday();
            setAssignment(data);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '오늘의 추천을 가져오지 못했습니다';
            setError(message);
        } finally {
            setBusy(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const [recordData, stats] = await Promise.all([
                    workoutRecordsApi.getUserRecords(),
                    personalStatsApi.getStats(),
                ]);
                if (cancelled) return;
                setRecords(recordData.records ?? []);
                setTotalWorkouts(stats.total_workouts);
            } catch {
                if (!cancelled) {
                    setRecords([]);
                    setTotalWorkouts(null);
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            const data = await todayApi.refresh();
            setAssignment(data);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '추천 새로받기에 실패했습니다';
            window.alert(message);
        } finally {
            setRefreshing(false);
        }
    };

    const handleSkip = async () => {
        try {
            const res = await todayApi.skip();
            setAssignment(res.assignment);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '건너뛰기에 실패했습니다';
            window.alert(message);
        }
    };

    const handleStart = () => {
        if (assignment?.program_id) {
            setTimerOpen(true);
        }
    };

    const handleTimerComplete = async (seconds: number) => {
        try {
            const res = await todayApi.complete({ completion_time: seconds });
            setAssignment(res.assignment);
            setTimerOpen(false);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '완료 기록에 실패했습니다';
            window.alert(message);
        }
    };

    if (busy) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ p: 3 }}>
                <Alert severity="error" action={
                    <Button color="inherit" size="small" onClick={load}>다시 시도</Button>
                }>{error}</Alert>
            </Box>
        );
    }

    const program = assignment?.program;
    const completed = !!assignment?.completed_at;
    const skipped = !!assignment?.skipped_at;
    const refreshLeft = Math.max(
        0,
        (assignment?.daily_refresh_limit ?? 3) - (assignment?.refresh_count ?? 0)
    );
    const days = weekStrip(records);
    const activeDays = days.filter((day) => day.count > 0).length;
    const streak = currentStreak(records);
    const recent = recentRecords(records, 4);
    const ring = Math.round((activeDays / 7) * 360);
    const meta = [
        program?.difficulty,
        assignment?.duration_estimate_minutes ? `${assignment.duration_estimate_minutes}분` : null,
        assignment?.intensity_hint ? `강도 ${assignment.intensity_hint}` : null,
        sourceLabel(assignment?.source),
    ].filter((part): part is string => Boolean(part));

    if (timerOpen && program) {
        return (
            <MuiWorkoutTimer
                programTitle={program.title}
                onComplete={handleTimerComplete}
                onCancel={() => setTimerOpen(false)}
            />
        );
    }

    return (
        <Box sx={{ bgcolor: '#070707', color: '#f5f5f7', minHeight: 'calc(100dvh - 128px)' }}>
            <Box
                className="wb-rise"
                sx={{
                    maxWidth: 1120,
                    mx: 'auto',
                    px: { xs: 2, md: 5 },
                    py: { xs: 4, md: 8 },
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.5fr) minmax(280px, 0.7fr)' },
                    gap: { xs: 5, md: 8 },
                    alignItems: 'start',
                }}
            >
                <Box>
                    <Typography sx={{ letterSpacing: '0.18em', fontSize: '0.75rem', fontWeight: 700, color: '#8e8e93' }}>
                        {formatDate(assignment?.assignment_date || new Date().toISOString())}
                    </Typography>
                    <Typography
                        variant="h1"
                        component="h1"
                        sx={{
                            mt: 2,
                            color: '#f5f5f7',
                            fontSize: { xs: '3.4rem', md: '5.6rem' },
                            lineHeight: 0.92,
                            letterSpacing: '-0.055em',
                            fontWeight: 700,
                        }}
                    >
                        {program?.title || '오늘의 운동'}
                    </Typography>

                    {assignment && !program && (
                        <Alert
                            severity="info"
                            sx={{ mt: 3 }}
                            action={
                                <Button color="inherit" size="small" onClick={goPreferences}>
                                    선호 입력
                                </Button>
                            }
                        >
                            추천 가능한 WOD가 부족합니다. 선호도를 입력하거나 라이브러리에 새 WOD를 추가해 보세요.
                        </Alert>
                    )}

                    <Box
                        className="wb-rise"
                        sx={{
                            mt: 4,
                            animationDelay: '70ms',
                            bgcolor: '#161618',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '24px',
                            p: { xs: 2.5, sm: 4 },
                        }}
                    >
                        <Typography sx={{ letterSpacing: '0.16em', fontSize: '0.75rem', fontWeight: 700, color: '#0a84ff' }}>
                            {completed ? '완료' : skipped ? '건너뜀' : '오늘의 WOD'}
                        </Typography>
                        {meta.length > 0 && (
                            <Typography sx={{ mt: 1.5, color: '#f5f5f7', fontSize: '1.05rem' }}>
                                {meta.join('  ·  ')}
                            </Typography>
                        )}
                        <Typography sx={{ mt: 2, maxWidth: 560, fontSize: '1.15rem', color: '#aeaeb2', lineHeight: 1.55 }}>
                            {assignment?.ai_rationale
                                || (xaiOn
                                    ? 'AI가 고른 오늘의 WOD입니다. 닉네임·사진·체지방은 보내지 않습니다.'
                                    : '지금은 후보 중에서 고릅니다. AI 추천은 동의한 뒤에만 켜집니다.')}
                        </Typography>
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
                            sx={{
                                mt: 3,
                                px: 0,
                                minHeight: 44,
                                display: 'flex',
                                justifyContent: 'flex-start',
                                color: '#0a84ff',
                            }}
                        >
                            {xaiOn ? '동의 철회' : 'AI 추천 동의'}
                        </Button>
                        <Button
                            variant="contained"
                            size="large"
                            fullWidth
                            startIcon={<PlayArrowIcon />}
                            disabled={!program?.id || completed}
                            onClick={handleStart}
                            sx={{
                                mt: 1.5,
                                minHeight: 56,
                                fontSize: '1.15rem',
                                fontWeight: 700,
                                bgcolor: '#0a84ff',
                                color: '#fff',
                                borderRadius: 999,
                                '&:hover': { bgcolor: '#0071e3' },
                            }}
                        >
                            {completed ? '오늘 운동 완료' : '시작하기'}
                        </Button>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
                            <Button
                                variant="text"
                                startIcon={<RefreshIcon />}
                                onClick={handleRefresh}
                                disabled={refreshLeft <= 0 || refreshing || completed}
                                sx={{ minHeight: 44, color: '#f5f5f7', justifyContent: 'flex-start' }}
                            >
                                {refreshing ? '추천 중…' : `다른 추천 (${refreshLeft})`}
                            </Button>
                            <Button
                                variant="text"
                                startIcon={<SkipNextIcon />}
                                onClick={handleSkip}
                                disabled={completed || skipped}
                                sx={{ minHeight: 44, color: '#ff9f0a', justifyContent: 'flex-start' }}
                            >
                                건너뛰기
                            </Button>
                        </Stack>
                    </Box>

                    {assignment?.completed_at && (
                        <Alert severity="success" sx={{ mt: 2 }}>
                            오늘 운동을 완료하셨어요. 기록은 History에서 확인할 수 있습니다.
                        </Alert>
                    )}
                </Box>

                <Stack spacing={2.5} className="wb-rise" sx={{ animationDelay: '120ms' }}>
                    <Box
                        sx={{
                            bgcolor: '#161618',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '24px',
                            p: { xs: 2.5, sm: 3 },
                        }}
                    >
                            <Stack direction="row" spacing={2.5} alignItems="center">
                                <Box
                                    role="img"
                                    aria-label={`이번 주 ${activeDays}일 운동`}
                                    sx={{
                                        width: 108,
                                        height: 108,
                                        borderRadius: '50%',
                                        background: `conic-gradient(#0a84ff ${ring}deg, rgba(255,255,255,0.14) 0)`,
                                        display: 'grid',
                                        placeItems: 'center',
                                        flexShrink: 0,
                                    }}
                                >
                                    <Box
                                        sx={{
                                            width: 68,
                                            height: 68,
                                            borderRadius: '50%',
                                            bgcolor: '#161618',
                                            display: 'grid',
                                            placeItems: 'center',
                                            textAlign: 'center',
                                            lineHeight: 1,
                                        }}
                                    >
                                        <Box>
                                            <Typography sx={{ fontWeight: 700, letterSpacing: '-0.04em', fontSize: '1.5rem', lineHeight: 1, color: '#f5f5f7' }}>
                                                {activeDays}
                                            </Typography>
                                            <Typography variant="caption" sx={{ lineHeight: 1, color: '#8e8e93' }}>
                                                / 7
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                                <Box>
                                    <Typography sx={{ fontSize: '0.75rem', letterSpacing: '0.14em', fontWeight: 700, color: '#8e8e93' }}>이번 주</Typography>
                                    <Typography sx={{ fontSize: '2rem', fontWeight: 700, letterSpacing: '-0.045em', lineHeight: 1.05, color: '#f5f5f7' }}>
                                        {streak}일 연속
                                    </Typography>
                                    <Typography variant="body2" sx={{ mt: 0.5, color: '#aeaeb2' }}>
                                        {totalWorkouts == null ? '기록을 불러오는 중' : `누적 ${totalWorkouts}회`}
                                    </Typography>
                                </Box>
                            </Stack>
                            <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
                                {days.map((day) => (
                                    <Box key={day.key} sx={{ textAlign: 'center', minWidth: 28 }}>
                                        <Box
                                            sx={{
                                                width: 28,
                                                height: 28,
                                                mx: 'auto',
                                                borderRadius: 1,
                                                bgcolor: day.count > 0 ? '#f5f5f7' : 'rgba(255,255,255,0.08)',
                                                color: day.count > 0 ? '#111' : '#8e8e93',
                                                display: 'grid',
                                                placeItems: 'center',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                outline: day.isToday ? '2px solid' : 'none',
                                                outlineColor: '#f5f5f7',
                                                outlineOffset: 2,
                                            }}
                                        >
                                            {day.count > 0 ? day.count : ''}
                                        </Box>
                                        <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: '#8e8e93' }}>
                                            {day.label}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                    </Box>

                    <Box
                        sx={{
                            bgcolor: '#161618',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '24px',
                            p: { xs: 2.5, sm: 3 },
                        }}
                    >
                            <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 1.5 }}>
                                <Typography variant="h6" sx={{ color: '#f5f5f7' }}>최근 기록</Typography>
                                <Button size="small" onClick={() => navigate('/history')} sx={{ minHeight: 44, color: '#0a84ff' }}>
                                    전체
                                </Button>
                            </Stack>
                            {recent.length === 0 ? (
                                <Typography variant="body2" sx={{ color: '#aeaeb2' }}>
                                    아직 기록이 없습니다. 오늘 운동을 마치면 여기에 쌓입니다.
                                </Typography>
                            ) : (
                                <Stack spacing={1.75}>
                                    {recent.map((record) => (
                                        <Stack key={record.id} direction="row" justifyContent="space-between" alignItems="baseline" spacing={2}>
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 650, letterSpacing: '-0.02em', color: '#f5f5f7' }} noWrap>
                                                    {record.program_title || '운동'}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: '#8e8e93' }}>
                                                    {formatDate(record.completed_at)}
                                                </Typography>
                                            </Box>
                                            <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 650, flexShrink: 0, color: '#f5f5f7' }}>
                                                {formatTime(record.completion_time)}
                                            </Typography>
                                        </Stack>
                                    ))}
                                </Stack>
                            )}
                    </Box>

                    <Button variant="text" onClick={goPreferences} sx={{ alignSelf: 'flex-start', px: 0, minHeight: 44, color: '#aeaeb2' }}>
                        선호도 설정
                    </Button>
                </Stack>
            </Box>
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
