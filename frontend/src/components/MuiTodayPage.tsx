import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import {
    Box, Typography, Button, Stack, Card, CardContent,
    CircularProgress, Alert,
} from './common/MuiComponents';
import {
    PlayArrowOutlined as PlayArrowIcon,
    RefreshOutlined as RefreshIcon,
    SkipNextOutlined as SkipNextIcon,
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
import { difficultyLabel, intensityLabel } from '../lib/workoutLabels';
import { programIsForDay, seoulToday } from '../lib/wodTitleDate';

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
    const theme = useTheme();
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
    // 제목이 다른 날(10/17)이거나 예전에 만든 이름 없는 WOD면 오늘 운동으로 보여 주지 않는다.
    const visibleProgram = program && programIsForDay(program, seoulToday()) ? program : null;
    const completed = !!visibleProgram && !!assignment?.completed_at;
    const skipped = !!visibleProgram && !!assignment?.skipped_at;
    const refreshLeft = Math.max(
        0,
        (assignment?.daily_refresh_limit ?? 3) - (assignment?.refresh_count ?? 0)
    );
    const days = weekStrip(records);
    const activeDays = days.filter((day) => day.count > 0).length;
    const streak = currentStreak(records);
    const recent = recentRecords(records, 4);
    const ringLength = 2 * Math.PI * 40;
    const ringDash = (activeDays / 7) * ringLength;
    const meta = [
        difficultyLabel(visibleProgram?.difficulty),
        visibleProgram && assignment?.duration_estimate_minutes ? `${assignment.duration_estimate_minutes}분` : null,
        visibleProgram && assignment?.intensity_hint ? `강도 ${intensityLabel(assignment.intensity_hint)}` : null,
        visibleProgram ? sourceLabel(assignment?.source) : null,
    ].filter((part): part is string => Boolean(part));
    const headline = visibleProgram?.title || '오늘 운동이 없습니다';

    return (
        <Box sx={{ maxWidth: 1120, mx: 'auto', px: { xs: 2, md: 5 }, py: { xs: 3, md: 6 } }}>
            <Box
                className="wb-rise"
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.45fr) minmax(280px, 0.75fr)' },
                    gap: { xs: 4, md: 6 },
                    alignItems: 'start',
                }}
            >
                <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {formatDate(assignment?.assignment_date || new Date().toISOString())}
                    </Typography>
                    <Typography
                        variant="h1"
                        component="h1"
                        sx={{
                            mt: 1,
                            maxWidth: '100%',
                            fontSize: 28,
                            lineHeight: 1.25,
                            letterSpacing: '-0.02em',
                            fontWeight: 700,
                            overflowWrap: 'anywhere',
                            wordBreak: 'break-word',
                        }}
                    >
                        {headline}
                    </Typography>

                    <Card className="wb-rise" sx={{ mt: 4, animationDelay: '70ms' }}>
                        <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                            {visibleProgram ? (
                            <>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                {completed ? '완료' : skipped ? '건너뜀' : '오늘의 WOD'}
                            </Typography>
                            {meta.length > 0 && (
                                <Typography variant="body1" color="text.secondary" sx={{ mt: 1.5 }}>
                                    {meta.join('  ·  ')}
                                </Typography>
                            )}
                            <Typography variant="body1" sx={{ mt: 2.5, maxWidth: 560, lineHeight: 1.6 }}>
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
                                    minHeight: 48,
                                    color: 'text.primary',
                                    display: 'flex',
                                    justifyContent: 'flex-start',
                                }}
                            >
                                {xaiOn ? '동의 철회' : 'AI 추천 동의'}
                            </Button>
                            <Button
                                variant="contained"
                                size="large"
                                fullWidth
                                startIcon={<PlayArrowIcon />}
                                disabled={!visibleProgram?.id || completed}
                                onClick={handleStart}
                                sx={{ mt: 1.5, minHeight: 48, fontSize: '1rem', fontWeight: 700 }}
                            >
                                {completed ? '오늘 운동 완료' : '시작하기'}
                            </Button>
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
                                <Button
                                    variant="text"
                                    startIcon={<RefreshIcon />}
                                    onClick={handleRefresh}
                                    disabled={refreshLeft <= 0 || refreshing || completed}
                                    sx={{ minHeight: 48, color: 'text.secondary' }}
                                >
                                    {refreshing ? '추천 중' : `다른 추천 (${refreshLeft})`}
                                </Button>
                                <Button
                                    variant="text"
                                    startIcon={<SkipNextIcon />}
                                    onClick={handleSkip}
                                    disabled={completed || skipped}
                                    sx={{ minHeight: 48, color: 'text.secondary' }}
                                >
                                    건너뛰기
                                </Button>
                            </Stack>
                            </>
                            ) : (
                            <>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                오늘의 WOD
                            </Typography>
                            <Typography variant="body1" sx={{ mt: 2.5, maxWidth: 560, lineHeight: 1.6 }}>
                                오늘 날짜의 WOD가 없습니다. 새 운동을 만들면 이 화면에 표시됩니다.
                            </Typography>
                            <Button
                                variant="contained"
                                size="large"
                                fullWidth
                                onClick={() => navigate('/create')}
                                sx={{ mt: 3, minHeight: 48, fontSize: '1rem', fontWeight: 700 }}
                            >
                                WOD 만들기
                            </Button>
                            <Button
                                variant="text"
                                onClick={goPreferences}
                                sx={{ mt: 1, px: 0, minHeight: 48, color: 'text.secondary', display: 'flex', justifyContent: 'flex-start' }}
                            >
                                선호도 설정
                            </Button>
                            </>
                            )}
                        </CardContent>
                    </Card>

                    {visibleProgram && assignment?.completed_at && (
                        <Alert severity="success" sx={{ mt: 2 }}>
                            오늘 운동을 완료하셨어요. 기록 탭에서 확인할 수 있습니다.
                        </Alert>
                    )}
                </Box>

                <Stack spacing={3} className="wb-rise" sx={{ animationDelay: '120ms', pt: { md: 8 } }}>
                    <Card>
                        <CardContent sx={{ p: 3 }}>
                            <Stack direction="row" spacing={2.5} alignItems="center">
                                <Box
                                    role="img"
                                    aria-label={`이번 주 ${activeDays}일 운동`}
                                    sx={{ width: 92, height: 92, position: 'relative', flexShrink: 0 }}
                                >
                                    <Box
                                        component="svg"
                                        viewBox="0 0 92 92"
                                        aria-hidden="true"
                                        sx={{ width: 92, height: 92, display: 'block' }}
                                    >
                                        <circle cx="46" cy="46" r="40" fill="none" stroke={theme.palette.divider} strokeWidth="4" />
                                        {activeDays > 0 && (
                                            <circle
                                                cx="46"
                                                cy="46"
                                                r="40"
                                                fill="none"
                                                stroke={theme.palette.primary.main}
                                                strokeWidth="4"
                                                strokeDasharray={`${ringDash} ${ringLength}`}
                                                strokeLinecap="butt"
                                                transform="rotate(-90 46 46)"
                                            />
                                        )}
                                    </Box>
                                    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', lineHeight: 1 }}>
                                        <Box>
                                            <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 24, lineHeight: 1, color: 'text.primary' }}>
                                                {activeDays}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                                                / 7
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                                <Box>
                                    <Typography variant="overline" color="text.secondary">이번 주</Typography>
                                    <Typography sx={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>
                                        {streak}일 연속
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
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
                                                bgcolor: 'transparent',
                                                color: 'text.primary',
                                                border: '1px solid',
                                                borderColor: day.count > 0 ? 'text.primary' : 'divider',
                                                display: 'grid',
                                                placeItems: 'center',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                outline: day.isToday ? '2px solid' : 'none',
                                                outlineColor: 'text.primary',
                                                outlineOffset: 2,
                                            }}
                                        >
                                            {day.count > 0 ? day.count : ''}
                                        </Box>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                                            {day.label}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent sx={{ p: 3 }}>
                            <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 1.5 }}>
                                <Typography variant="h6">최근 기록</Typography>
                                <Button size="small" onClick={() => navigate('/history')} sx={{ minHeight: 48 }}>
                                    전체
                                </Button>
                            </Stack>
                            {recent.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                    아직 기록이 없습니다. 오늘 운동을 마치면 여기에 쌓입니다.
                                </Typography>
                            ) : (
                                <Stack spacing={1.75}>
                                    {recent.map((record) => (
                                        <Stack key={record.id} direction="row" justifyContent="space-between" alignItems="baseline" spacing={2}>
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 700, letterSpacing: '-0.02em' }} noWrap>
                                                    {record.program_title || '운동'}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {formatDate(record.completed_at)}
                                                </Typography>
                                            </Box>
                                            <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, flexShrink: 0 }}>
                                                {formatTime(record.completion_time)}
                                            </Typography>
                                        </Stack>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    <Button variant="text" onClick={goPreferences} sx={{ alignSelf: 'flex-start', px: 0, minHeight: 48, color: 'text.secondary' }}>
                        선호도 설정
                    </Button>
                </Stack>
            </Box>
            {timerOpen && visibleProgram && (
                <MuiWorkoutTimer
                    programTitle={visibleProgram.title}
                    onComplete={handleTimerComplete}
                    onCancel={() => setTimerOpen(false)}
                />
            )}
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
