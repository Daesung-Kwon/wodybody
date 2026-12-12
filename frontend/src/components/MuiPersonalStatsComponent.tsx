import React from 'react';
import { Box, Typography, Stack, Chip } from './common/MuiComponents';
import {
    TrendingUpOutlined as TrendingUpIcon,
    TrendingDownOutlined as TrendingDownIcon,
    TrendingFlatOutlined as TrendingFlatIcon,
    FitnessCenterOutlined as FitnessCenterIcon,
    TimerOutlined as TimerIcon,
    EmojiEventsOutlined as EmojiEventsIcon,
    BarChartOutlined as BarChartIcon,
} from '@mui/icons-material';
import { PersonalStats } from '../types';

interface MuiPersonalStatsComponentProps {
    stats: PersonalStats;
    onSetGoal: (programId: number) => void;
}

const valueSx = {
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.2,
    fontVariantNumeric: 'tabular-nums',
    color: 'text.primary',
} as const;

const unitSx = {
    fontSize: 13,
    fontWeight: 400,
    color: 'text.secondary',
    ml: 0.5,
} as const;

function StatCell({
    icon,
    label,
    children,
    hairlineRight,
    hairlineBottom,
}: {
    icon: React.ReactNode;
    label: string;
    children: React.ReactNode;
    hairlineRight?: boolean;
    hairlineBottom?: boolean;
}) {
    return (
        <Box
            sx={{
                p: 2,
                minWidth: 0,
                borderRight: hairlineRight ? '1px solid' : 'none',
                borderBottom: hairlineBottom ? '1px solid' : 'none',
                borderColor: 'divider',
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Box aria-hidden="true" sx={{ color: 'text.secondary', display: 'flex', '& .MuiSvgIcon-root': { fontSize: 20 } }}>
                    {icon}
                </Box>
                <Typography sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 400 }}>
                    {label}
                </Typography>
            </Stack>
            {children}
        </Box>
    );
}

const MuiPersonalStatsComponent: React.FC<MuiPersonalStatsComponentProps> = ({ stats }) => {
    const minutes = (seconds: number) => Math.floor(seconds / 60);
    const remain = (seconds: number) => seconds % 60;
    const improvement = stats.recent_improvement;
    const chipLabel = improvement > 0
        ? `최근 ${improvement.toFixed(1)}% 개선`
        : improvement < 0
            ? `최근 ${Math.abs(improvement).toFixed(1)}% 하락`
            : '변화 없음';
    const ChipIcon = improvement > 0 ? TrendingUpIcon : improvement < 0 ? TrendingDownIcon : TrendingFlatIcon;

    return (
        <Box
            data-testid="personal-stats-card"
            sx={{
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '16px',
                overflow: 'hidden',
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 2, pt: 2 }}>
                <Box aria-hidden="true" sx={{ color: 'text.secondary', display: 'flex' }}>
                    <BarChartIcon sx={{ fontSize: 20 }} />
                </Box>
                <Typography component="h2" sx={{ fontSize: 17, fontWeight: 700 }}>
                    개인 통계
                </Typography>
            </Stack>

            <Box
                data-testid="personal-stats-grid"
                sx={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    mt: 2,
                }}
            >
                <StatCell icon={<FitnessCenterIcon />} label="총 운동 횟수" hairlineRight hairlineBottom>
                    <Typography sx={valueSx}>
                        {stats.total_workouts}
                        <Box component="span" sx={unitSx}>회</Box>
                    </Typography>
                </StatCell>
                <StatCell icon={<TimerIcon />} label="평균 기록" hairlineBottom>
                    <Typography sx={valueSx}>
                        {minutes(stats.average_time)}
                        <Box component="span" sx={unitSx}>분</Box>
                        {' '}
                        {remain(stats.average_time)}
                        <Box component="span" sx={unitSx}>초</Box>
                    </Typography>
                </StatCell>
                <StatCell icon={<EmojiEventsIcon />} label="최고 기록" hairlineRight>
                    <Typography sx={valueSx}>
                        {minutes(stats.best_time)}
                        <Box component="span" sx={unitSx}>분</Box>
                        {' '}
                        {remain(stats.best_time)}
                        <Box component="span" sx={unitSx}>초</Box>
                    </Typography>
                    <Chip
                        icon={<ChipIcon aria-hidden="true" />}
                        label={chipLabel}
                        variant="outlined"
                        size="small"
                        sx={{
                            mt: 1,
                            height: 32,
                            color: improvement > 0 ? 'success.main' : improvement < 0 ? 'error.main' : 'text.secondary',
                            borderColor: improvement > 0 ? 'success.main' : improvement < 0 ? 'error.main' : 'divider',
                            '& .MuiChip-icon': {
                                color: 'inherit',
                                fontSize: 16,
                            },
                        }}
                    />
                </StatCell>
                <StatCell icon={<TrendingUpIcon />} label="최근 개선도">
                    <Typography sx={{ ...valueSx, color: improvement > 0 ? 'success.main' : improvement < 0 ? 'error.main' : 'text.primary' }}>
                        {improvement > 0 ? '+' : ''}{improvement.toFixed(1)}
                        <Box component="span" sx={unitSx}>%</Box>
                    </Typography>
                </StatCell>
            </Box>
        </Box>
    );
};

export default MuiPersonalStatsComponent;
