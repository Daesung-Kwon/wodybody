import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { DailyAssignment, ProgramExercise, WorkoutRecord } from '../types';
import { exerciseApi, personalStatsApi, todayApi, workoutRecordsApi } from '../utils/api';
import XaiTransferConsentDialog from '@burnfat/components/XaiTransferConsentDialog';
import {
    clearXaiTransferConsent,
    hasXaiTransferConsent,
    saveXaiTransferConsent,
} from '@burnfat/lib/xaiTransferConsent';
import { calendarWeek, currentStreak, recentRecords } from '../lib/workoutProgress';
import { difficultyLabel, intensityLabel } from '../lib/workoutLabels';
import { programIsForDay, seoulToday } from '../lib/wodTitleDate';
import { formatClock, formatSeoulDateLine, formatShortDate } from '../lib/formatDisplay';
import { movesFromExercises, patternLabel, type WodMove } from '../lib/wodMoves';
import { track } from '../lib/analytics';
import { useWindowClass } from '../hooks/useWindowClass';
import { horizontalPadding } from '../lib/windowClass';
import { WbOutlineButton, WbPrimaryButton } from './wb/WbButtons';
import WbSkeleton from './wb/WbSkeleton';
import WeekStrip from './today/WeekStrip';

interface MuiTodayPageProps {
    goPreferences: () => void;
}

const TODAY_CACHE_KEY = 'wb-today-cache';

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

const MuiTodayPage: React.FC<MuiTodayPageProps> = () => {
    const navigate = useNavigate();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const [assignment, setAssignment] = useState<DailyAssignment | null>(() => readCache());
    const [busy, setBusy] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [consentOpen, setConsentOpen] = useState(false);
    const [xaiOn, setXaiOn] = useState(hasXaiTransferConsent);
    const [records, setRecords] = useState<WorkoutRecord[]>([]);
    const [moves, setMoves] = useState<WodMove[]>([]);

    const load = useCallback(async () => {
        setBusy(true);
        setError(null);
        try {
            const data = await todayApi.getToday();
            setAssignment(data);
            writeCache(data);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '오늘의 추천을 가져오지 못했습니다';
            setError(message);
            setAssignment((prev) => prev ?? readCache());
        } finally {
            setBusy(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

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

    const program = assignment?.program;
    const visibleProgram = program && programIsForDay(program, seoulToday()) ? program : null;

    useEffect(() => {
        const programId = visibleProgram?.id;
        if (!programId) {
            setMoves([]);
            return;
        }
        let cancelled = false;
        void exerciseApi.getProgramExercises(programId)
            .then((res) => {
                if (!cancelled) setMoves(movesFromExercises(res.exercises as ProgramExercise[]));
            })
            .catch(() => {
                if (!cancelled) setMoves([]);
            });
        return () => {
            cancelled = true;
        };
    }, [visibleProgram?.id]);

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            const data = await todayApi.refresh();
            setAssignment(data);
            writeCache(data);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '추천 새로받기에 실패했습니다';
            setError(message);
        } finally {
            setRefreshing(false);
        }
    };

    const handleSkip = async () => {
        try {
            const res = await todayApi.skip();
            setAssignment(res.assignment);
            writeCache(res.assignment);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '건너뛰기에 실패했습니다';
            setError(message);
        }
    };

    const handleStart = () => {
        if (assignment?.program_id) navigate('/timer');
    };

    const handleCrew = () => {
        track('crew_room_open');
        if (assignment?.program_id && visibleProgram && !assignment.completed_at) {
            navigate('/timer');
        }
    };

    const today = seoulToday();
    const days = calendarWeek(records, today);
    const activeDays = days.filter((day) => day.count > 0).length;
    const streak = currentStreak(records, today);
    const recent = recentRecords(records, 4);
    const completed = !!visibleProgram && !!assignment?.completed_at;
    const skipped = !!visibleProgram && !!assignment?.skipped_at;
    const refreshLeft = Math.max(
        0,
        (assignment?.daily_refresh_limit ?? 3) - (assignment?.refresh_count ?? 0),
    );
    const meta = [
        patternLabel(visibleProgram?.workout_type, visibleProgram?.target_value),
        visibleProgram && assignment?.duration_estimate_minutes
            ? `${assignment.duration_estimate_minutes}분`
            : null,
        difficultyLabel(visibleProgram?.difficulty),
        visibleProgram && assignment?.intensity_hint
            ? `강도 ${intensityLabel(assignment.intensity_hint)}`
            : null,
    ].filter((part): part is string => Boolean(part));

    const header = (
        <Box sx={{ mb: 2 }}>
            <Typography sx={{ color: 'var(--wb-text-secondary)', fontWeight: 600 }}>
                {formatSeoulDateLine(today)}
            </Typography>
            <Typography variant="h3" component="h1" sx={{ fontWeight: 800, mt: 0.5, color: 'var(--wb-text)' }}>
                오늘의 WOD
            </Typography>
        </Box>
    );

    const streakCard = (
        <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5, alignItems: 'stretch' }}>
                <Box sx={{ flexShrink: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
                        {streak}일 연속
                    </Typography>
                    <Typography sx={{ color: 'var(--wb-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        이번 주 {activeDays}/7회
                    </Typography>
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <WeekStrip days={days} />
                </Box>
            </Box>
        </Box>
    );

    const crewRow = (
        <Button
            onClick={handleCrew}
            sx={{
                mt: expanded ? 2 : 1.5,
                width: '100%',
                justifyContent: 'flex-start',
                textAlign: 'left',
                bgcolor: expanded ? 'transparent' : 'var(--wb-surface)',
                borderRadius: '16px',
                px: 2,
                py: 1.5,
                minHeight: 64,
                color: 'var(--wb-text)',
            }}
        >
            <GroupsOutlinedIcon sx={{ mr: 1.5, color: 'var(--wb-text)' }} />
            <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 700 }}>크루와 함께하기</Typography>
                <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem' }}>
                    링크 하나로 같은 타이머 시작
                </Typography>
            </Box>
            <ChevronRightIcon />
        </Button>
    );

    const recentBlock = (
        <Box sx={{ mt: expanded ? 3 : 0 }}>
            {expanded ? (
                <Typography sx={{ fontWeight: 700, mb: 1.5 }}>최근 기록</Typography>
            ) : null}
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
                        <Typography sx={{ fontWeight: 700 }}>{record.program_title || '운동'}</Typography>
                        <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem' }}>
                            {formatShortDate(record.completed_at)}
                        </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {formatClock(record.completion_time)}
                    </Typography>
                </Box>
            ))}
        </Box>
    );

    if (busy && !assignment) {
        return (
            <Box sx={{ px: `${pad}px`, py: 2 }} aria-busy="true" aria-label="오늘 화면 불러오는 중">
                {header}
                <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2, minHeight: 320 }}>
                    <WbSkeleton height={16} width="40%" />
                    <Box sx={{ mt: 2 }}><WbSkeleton height={32} width="60%" /></Box>
                    <Box sx={{ mt: 2 }}><WbSkeleton height={28} /></Box>
                    <Box sx={{ mt: 1.5 }}><WbSkeleton height={28} /></Box>
                    <Box sx={{ mt: 1.5 }}><WbSkeleton height={28} /></Box>
                    <Box sx={{ mt: 1.5 }}><WbSkeleton height={28} /></Box>
                    <Box sx={{ mt: 2 }}><WbSkeleton height={56} radius={12} /></Box>
                </Box>
                <Box sx={{ mt: 1.5 }}><WbSkeleton height={88} radius={16} /></Box>
            </Box>
        );
    }

    const wodCard = (
        <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2 }}>
            {error ? (
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ color: 'var(--wb-error)' }}>{error}</Typography>
                    <WbOutlineButton onClick={() => void load()} sx={{ mt: 1 }}>
                        다시 시도
                    </WbOutlineButton>
                </Box>
            ) : null}

            {!visibleProgram ? (
                <>
                    <Typography sx={{ color: 'var(--wb-text)' }}>오늘 등록된 WOD가 없습니다</Typography>
                    <WbPrimaryButton onClick={() => navigate('/library')} sx={{ mt: 2 }}>
                        WOD 직접 고르기
                    </WbPrimaryButton>
                </>
            ) : (
                <>
                    {meta.length > 0 ? (
                        <Typography sx={{ color: 'var(--wb-text-secondary)', fontWeight: 600 }}>
                            {meta.join('  ')}
                        </Typography>
                    ) : null}
                    <Typography variant="h4" sx={{ mt: 1, mb: 1, fontWeight: 700 }}>
                        {visibleProgram.title}
                    </Typography>
                    {moves.map((move) => (
                        <Box
                            key={`${move.reps}-${move.name}`}
                            sx={{
                                display: 'flex',
                                gap: 2,
                                py: 1.25,
                                borderTop: '1px solid var(--wb-border-subtle)',
                            }}
                        >
                            <Typography sx={{ width: 56, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                {move.reps}
                            </Typography>
                            <Typography>{move.name}</Typography>
                        </Box>
                    ))}

                    {completed ? (
                        <Box sx={{ mt: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                                <CheckCircleOutlineIcon sx={{ color: 'var(--wb-success)' }} />
                                <Typography sx={{ fontWeight: 700 }}>오늘 완료</Typography>
                            </Box>
                            <WbPrimaryButton onClick={() => navigate('/history')}>
                                기록 보기
                            </WbPrimaryButton>
                        </Box>
                    ) : (
                        <>
                            <WbPrimaryButton
                                startIcon={<PlayArrowIcon />}
                                disabled={!visibleProgram.id}
                                onClick={handleStart}
                                sx={{ mt: 2 }}
                            >
                                운동 시작하기
                            </WbPrimaryButton>
                            <Box sx={{ display: 'flex', justifyContent: 'space-around', mt: 1 }}>
                                <Button
                                    startIcon={<RefreshIcon />}
                                    onClick={() => void handleRefresh()}
                                    disabled={refreshLeft <= 0 || refreshing}
                                    sx={{ color: 'var(--wb-text-secondary)', minHeight: 48 }}
                                >
                                    {refreshing ? '불러오는 중' : '다른 WOD'}
                                </Button>
                                <Button
                                    startIcon={<SkipNextIcon />}
                                    onClick={() => void handleSkip()}
                                    disabled={skipped}
                                    sx={{ color: 'var(--wb-text-secondary)', minHeight: 48 }}
                                >
                                    건너뛰기
                                </Button>
                            </Box>
                        </>
                    )}
                </>
            )}
        </Box>
    );

    const secondary = (
        <Box>
            {expanded ? (
                <Typography sx={{ fontWeight: 700, mb: 1.5 }}>이번 주</Typography>
            ) : null}
            {streakCard}
            {crewRow}
            {expanded ? recentBlock : null}
        </Box>
    );

    return (
        <Box
            sx={{
                display: expanded ? 'grid' : 'block',
                gridTemplateColumns: expanded ? '2fr 1fr' : undefined,
                minHeight: expanded ? 'calc(100vh - 0px)' : undefined,
                pb: expanded ? 3 : '112px',
            }}
        >
            <Box sx={{ px: `${pad}px`, py: 2 }}>
                {header}
                {wodCard}
                {!expanded ? (
                    <Box sx={{ mt: 1.5 }}>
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
                            {xaiOn ? '동의 철회' : 'AI 추천 동의'}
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
                        {xaiOn ? '동의 철회' : 'AI 추천 동의'}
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
                    {secondary}
                </Box>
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
