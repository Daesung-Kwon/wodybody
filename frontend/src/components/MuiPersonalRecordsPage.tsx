import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import { PersonalStats, WorkoutRecord } from '../types';
import { personalStatsApi, workoutRecordsApi } from '../utils/api';
import { formatClock, formatMinutesSeconds, formatShortDate } from '../lib/formatDisplay';
import { seoulToday } from '../lib/wodTitleDate';
import { useWindowClass } from '../hooks/useWindowClass';
import { horizontalPadding } from '../lib/windowClass';
import { WbPrimaryButton, WbOutlineButton } from './wb/WbButtons';
import WbSkeleton from './wb/WbSkeleton';
import MuiGoalSettingModal from './MuiGoalSettingModal';

type SortKey = 'recent' | 'best';

const HISTORY_CACHE = 'wb-history-cache';

interface HistoryCache {
    records: WorkoutRecord[];
    stats: PersonalStats | null;
}

function readCache(): HistoryCache {
    try {
        const raw = sessionStorage.getItem(HISTORY_CACHE);
        return raw ? (JSON.parse(raw) as HistoryCache) : { records: [], stats: null };
    } catch {
        return { records: [], stats: null };
    }
}

function writeCache(value: HistoryCache): void {
    try {
        sessionStorage.setItem(HISTORY_CACHE, JSON.stringify(value));
    } catch {
        /* ignore */
    }
}

function bestByProgram(records: WorkoutRecord[]): Map<number, number> {
    const map = new Map<number, number>();
    for (const record of records) {
        if (!record.completion_time) continue;
        const prev = map.get(record.program_id);
        if (prev == null || record.completion_time < prev) map.set(record.program_id, record.completion_time);
    }
    return map;
}

const MuiPersonalRecordsPage: React.FC = () => {
    const navigate = useNavigate();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const cached = readCache();
    const [records, setRecords] = useState<WorkoutRecord[]>(cached.records);
    const [stats, setStats] = useState<PersonalStats | null>(cached.stats);
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<SortKey>('recent');
    const [goalProgram, setGoalProgram] = useState<{ id: number; title: string } | null>(null);

    const load = async () => {
        setBusy(true);
        setError(null);
        try {
            const [recordsData, statsData] = await Promise.all([
                workoutRecordsApi.getUserRecords(),
                personalStatsApi.getStats(),
            ]);
            setRecords(recordsData.records ?? []);
            setStats(statsData);
            writeCache({ records: recordsData.records ?? [], stats: statsData });
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : '기록을 불러오지 못했습니다');
            const fallback = readCache();
            setRecords((prev) => (prev.length > 0 ? prev : fallback.records));
            setStats((prev) => prev ?? fallback.stats);
        } finally {
            setBusy(false);
        }
    };

    useEffect(() => {
        void load();
    }, []);

    const bestMap = useMemo(() => bestByProgram(records), [records]);
    const sorted = useMemo(() => {
        const copy = [...records];
        if (sortBy === 'best') {
            copy.sort((a, b) => (a.completion_time || 1e9) - (b.completion_time || 1e9));
        } else {
            copy.sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());
        }
        return copy;
    }, [records, sortBy]);

    const today = seoulToday();
    const monthLabel = `${today.getMonth() + 1}월`;
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const recordDays = new Set(
        records
            .map((record) => new Date(record.completed_at))
            .filter((d) => d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear())
            .map((d) => d.getDate()),
    );

    const totalWorkouts = stats && Number.isFinite(stats.total_workouts) ? stats.total_workouts : 0;
    const averageTime = stats && Number.isFinite(stats.average_time) ? stats.average_time : 0;
    const bestTime = stats && Number.isFinite(stats.best_time) ? stats.best_time : 0;
    const recentImprovement = stats && Number.isFinite(stats.recent_improvement) ? stats.recent_improvement : 0;

    const statsGrid = stats ? (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                bgcolor: 'var(--wb-surface)',
                borderRadius: '16px',
                overflow: 'hidden',
            }}
        >
            {[
                { label: '총 운동', value: `${totalWorkouts}회` },
                { label: '평균 기록', value: formatMinutesSeconds(averageTime) },
                { label: '최고 기록', value: formatMinutesSeconds(bestTime) },
                {
                    label: '최근 변화',
                    value: `${recentImprovement > 0 ? '+' : ''}${recentImprovement}%`,
                    success: recentImprovement > 0,
                },
            ].map((cell, index) => (
                <Box
                    key={cell.label}
                    sx={{
                        p: 2,
                        borderRight: index % 2 === 0 ? '1px solid var(--wb-border-subtle)' : 'none',
                        borderBottom: index < 2 ? '1px solid var(--wb-border-subtle)' : 'none',
                    }}
                >
                    <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem' }}>{cell.label}</Typography>
                    <Typography
                        sx={{
                            mt: 0.5,
                            fontWeight: 800,
                            fontSize: '1.35rem',
                            fontVariantNumeric: 'tabular-nums',
                            color: cell.success ? 'var(--wb-success)' : 'var(--wb-text)',
                        }}
                    >
                        {cell.value}
                    </Typography>
                </Box>
            ))}
        </Box>
    ) : null;

    if (busy && records.length === 0 && !stats) {
        return (
            <Box sx={{ px: `${pad}px`, py: 2 }} aria-busy="true">
                <WbSkeleton height={160} radius={16} />
                <Box sx={{ mt: 3 }}><WbSkeleton height={24} width={120} /></Box>
                <Box sx={{ mt: 1.5 }}><WbSkeleton height={72} radius={16} /></Box>
                <Box sx={{ mt: 1.5 }}><WbSkeleton height={72} radius={16} /></Box>
                <Box sx={{ mt: 1.5 }}><WbSkeleton height={72} radius={16} /></Box>
            </Box>
        );
    }

    const list = (
        <Box>
            {error ? (
                <Box sx={{ mb: 2 }}>
                    <Typography sx={{ color: 'var(--wb-error)' }}>{error}</Typography>
                    <WbOutlineButton onClick={() => void load()} sx={{ mt: 1 }}>다시 시도</WbOutlineButton>
                </Box>
            ) : null}

            {statsGrid}

            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mt: 3,
                    mb: 1.5,
                    '@media (max-height: 620px)': { mt: 1.5, mb: 1 },
                }}
            >
                <Typography sx={{ fontWeight: 700, fontSize: '1.15rem' }}>최근 기록</Typography>
                <Box sx={{ display: 'flex', bgcolor: 'var(--wb-elevated)', borderRadius: 999, p: 0.5 }}>
                    {([
                        ['recent', '최신순'],
                        ['best', '최고 기록'],
                    ] as const).map(([key, label]) => (
                        <Button
                            key={key}
                            onClick={() => setSortBy(key)}
                            sx={{
                                minHeight: 40,
                                px: 1.5,
                                borderRadius: 999,
                                bgcolor: sortBy === key ? 'var(--wb-surface)' : 'transparent',
                                color: 'var(--wb-text)',
                            }}
                        >
                            {label}
                        </Button>
                    ))}
                </Box>
            </Box>

            {sorted.length === 0 ? (
                <Box
                    sx={{
                        bgcolor: 'var(--wb-surface)',
                        borderRadius: '16px',
                        p: 2,
                        '@media (max-height: 620px)': { p: 1.5 },
                    }}
                >
                    <Typography>아직 기록이 없습니다</Typography>
                    <WbPrimaryButton
                        sx={{ mt: 2, '@media (max-height: 620px)': { mt: 1 } }}
                        onClick={() => navigate('/today')}
                    >
                        오늘 WOD 시작하기
                    </WbPrimaryButton>
                </Box>
            ) : (
                sorted.map((record) => {
                    const isPr = bestMap.get(record.program_id) === record.completion_time;
                    return (
                        <Box
                            key={record.id}
                            sx={{
                                bgcolor: 'var(--wb-surface)',
                                borderRadius: '16px',
                                p: 2,
                                mb: 1.5,
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: 2,
                            }}
                        >
                            <Box>
                                <Typography sx={{ fontWeight: 700 }}>{record.program_title || '운동'}</Typography>
                                <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.875rem' }}>
                                    {formatShortDate(record.completed_at)}
                                </Typography>
                                <Button
                                    onClick={() => setGoalProgram({ id: record.program_id, title: record.program_title || '운동' })}
                                    sx={{ px: 0, minHeight: 40, color: 'var(--wb-text-tertiary)' }}
                                >
                                    목표 설정
                                </Button>
                            </Box>
                            <Typography
                                sx={{
                                    fontWeight: 800,
                                    fontVariantNumeric: 'tabular-nums',
                                    color: isPr ? 'var(--wb-success)' : 'var(--wb-text)',
                                }}
                            >
                                {isPr ? `PR ${formatClock(record.completion_time)}` : formatClock(record.completion_time)}
                            </Typography>
                        </Box>
                    );
                })
            )}
        </Box>
    );

    const side = (
        <Box>
            <Typography sx={{ fontWeight: 700, mb: 1.5 }}>{monthLabel}</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
                    <Box
                        key={day}
                        sx={{
                            height: 32,
                            display: 'grid',
                            placeItems: 'center',
                            borderRadius: '8px',
                            fontVariantNumeric: 'tabular-nums',
                            bgcolor: recordDays.has(day) ? 'var(--wb-elevated)' : 'transparent',
                            color: day === today.getDate() ? 'var(--wb-accent)' : 'var(--wb-text-secondary)',
                            fontWeight: day === today.getDate() ? 700 : 500,
                        }}
                    >
                        {day}
                    </Box>
                ))}
            </Box>
            <Typography sx={{ fontWeight: 700, mt: 3, mb: 1 }}>개인 최고 기록</Typography>
            {[...bestMap.entries()].slice(0, 5).map(([programId, time]) => {
                const title = records.find((r) => r.program_id === programId)?.program_title || '운동';
                return (
                    <Box key={programId} sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
                        <Typography>{title}</Typography>
                        <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--wb-success)' }}>
                            {formatClock(time)}
                        </Typography>
                    </Box>
                );
            })}
        </Box>
    );

    return (
        <Box
            sx={{
                display: expanded ? 'grid' : 'block',
                gridTemplateColumns: expanded ? '2fr 1fr' : undefined,
                pb: expanded ? 3 : 0,
            }}
        >
            <Box
                sx={{
                    px: `${pad}px`,
                    py: 2,
                    '@media (max-height: 620px)': { py: 1 },
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        mb: 1,
                        '@media (max-height: 620px)': { mb: 0.5 },
                    }}
                >
                    <IconButton aria-label="달력" sx={{ color: 'var(--wb-text)' }}>
                        <CalendarMonthOutlinedIcon />
                    </IconButton>
                </Box>
                {list}
            </Box>
            {expanded ? (
                <Box sx={{ px: `${pad}px`, py: 2, borderLeft: '1px solid var(--wb-border-subtle)' }}>
                    {side}
                </Box>
            ) : null}
            {goalProgram ? (
                <MuiGoalSettingModal
                    isOpen
                    onClose={() => setGoalProgram(null)}
                    onSave={() => {
                        setGoalProgram(null);
                        void load();
                    }}
                    programId={goalProgram.id}
                    programTitle={goalProgram.title}
                />
            ) : null}
        </Box>
    );
};

export default MuiPersonalRecordsPage;
