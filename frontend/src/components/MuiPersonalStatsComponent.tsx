import React from 'react';
import {
    Box, Typography, Stack, Chip, Paper
} from './common/MuiComponents';
import {
    TrendingUp as TrendingUpIcon,
    TrendingDown as TrendingDownIcon,
    TrendingFlat as TrendingFlatIcon,
    FitnessCenter as FitnessCenterIcon,
    Timer as TimerIcon,
    EmojiEvents as EmojiEventsIcon,
    BarChart as BarChartIcon,
} from '@mui/icons-material';
import { PersonalStats } from '../types';

interface MuiPersonalStatsComponentProps {
    stats: PersonalStats;
    onSetGoal: (programId: number) => void;
}

const MuiPersonalStatsComponent: React.FC<MuiPersonalStatsComponentProps> = ({ stats, onSetGoal }) => {

    const formatTime = (seconds: number): string => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}분 ${remainingSeconds}초`;
    };

    const getImprovementText = (improvement: number): string => {
        if (improvement > 0) {
            return `최근 ${improvement.toFixed(1)}% 개선됨! 🎉`;
        } else if (improvement < 0) {
            return `최근 ${Math.abs(improvement).toFixed(1)}% 느려짐`;
        } else {
            return '변화 없음';
        }
    };

    const getImprovementColor = (improvement: number): 'success' | 'error' | 'default' => {
        if (improvement > 0) return 'success';
        if (improvement < 0) return 'error';
        return 'default';
    };

    const getImprovementIcon = (improvement: number) => {
        if (improvement > 0) return <TrendingUpIcon />;
        if (improvement < 0) return <TrendingDownIcon />;
        return <TrendingFlatIcon />;
    };

    return (
        <Paper sx={{ p: 3, borderRadius: 2, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                <BarChartIcon />
                개인 통계
            </Typography>

            {/* 통계 타일 2×2 */}
            <Box sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                overflow: 'hidden'
            }}>
                {/* 1번: 총 운동 횟수 */}
                <Box sx={{ p: 2 }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <FitnessCenterIcon sx={{ color: 'success.main', fontSize: 20 }} />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>총 운동 횟수</Typography>
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700, mt: 1, color: 'text.primary' }}>{stats.total_workouts}회</Typography>
                </Box>

                {/* 2번: 평균 기록 */}
                <Box sx={{ p: 2, borderLeft: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <TimerIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>평균 기록</Typography>
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700, mt: 1, color: 'text.primary' }}>{formatTime(stats.average_time)}</Typography>
                </Box>

                {/* 3번: 최고 기록 */}
                <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <EmojiEventsIcon sx={{ color: 'warning.main', fontSize: 20 }} />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>최고 기록</Typography>
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700, mt: 1, color: 'text.primary' }}>{formatTime(stats.best_time)}</Typography>
                </Box>

                {/* 4번: 최근 개선도 */}
                <Box sx={{ p: 2, borderLeft: '1px solid', borderTop: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <Box component="span" sx={{ display: 'inline-flex', color: 'secondary.main', '& svg': { fontSize: 20 } }}>{getImprovementIcon(stats.recent_improvement)}</Box>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>최근 개선도</Typography>
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700, mt: 1, color: 'text.primary' }}>{stats.recent_improvement > 0 ? '+' : ''}{stats.recent_improvement.toFixed(1)}%</Typography>
                </Box>
            </Box>

            {/* 개선도 상세 정보 */}
            <Box sx={{ mt: 2 }}>
                <Stack direction="row" alignItems="center" justifyContent="center" spacing={2}>
                    <Chip
                        icon={getImprovementIcon(stats.recent_improvement)}
                        label={getImprovementText(stats.recent_improvement)}
                        color={getImprovementColor(stats.recent_improvement)}
                        variant="filled"
                        sx={{ fontWeight: 600 }}
                    />
                </Stack>
            </Box>

        </Paper>
    );
};

export default MuiPersonalStatsComponent;
