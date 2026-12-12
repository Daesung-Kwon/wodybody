import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    LinearProgress,
    Stack,
    Alert,
    Button,
    IconButton,
    Tooltip,
    Divider,
} from './common/MuiComponents';
import {
    FitnessCenterOutlined as FitnessCenterIcon,
    PublicOutlined as PublicIcon,
    ScheduleOutlined as ScheduleIcon,
    RefreshOutlined as RefreshIcon,
    DiamondOutlined as DiamondIcon,
} from '@mui/icons-material';
import { WodStatus } from '../types';
import { wodStatusApi } from '../utils/api';
import MuiPremiumUpgradeModal from './MuiPremiumUpgradeModal';

const countSx = {
    fontSize: 20,
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    color: 'text.primary',
} as const;

const MuiWodStatusCard: React.FC = () => {
    const [wodStatus, setWodStatus] = useState<WodStatus | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState<boolean>(false);

    const loadWodStatus = async () => {
        try {
            setLoading(true);
            setError(null);
            const status = await wodStatusApi.getStatus();
            setWodStatus(status);
        } catch (err) {
            console.error('WOD status load failed:', err);
            setError('WOD 현황을 불러오는데 실패했습니다.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadWodStatus();
    }, []);

    if (loading) {
        return (
            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Typography component="h2" sx={{ mb: 2, fontSize: 17, fontWeight: 700 }}>
                        WOD 현황
                    </Typography>
                    <LinearProgress />
                </CardContent>
            </Card>
        );
    }

    if (error || !wodStatus) {
        return (
            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Alert
                        severity="error"
                        action={
                            <Button size="small" onClick={loadWodStatus}>
                                다시 시도
                            </Button>
                        }
                    >
                        {error || 'WOD 현황을 불러올 수 없습니다.'}
                    </Alert>
                </CardContent>
            </Card>
        );
    }

    const totalProgress = (wodStatus.total_wods / wodStatus.max_total_wods) * 100;
    const publicProgress = (wodStatus.public_wods / wodStatus.max_public_wods) * 100;

    return (
        <Card sx={{ mb: 3 }}>
            <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Typography component="h2" sx={{ fontWeight: 700, fontSize: 17, color: 'text.primary' }}>
                        WOD 현황
                    </Typography>
                    <Tooltip title="새로고침">
                        <IconButton size="small" onClick={loadWodStatus} aria-label="새로고침">
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Stack>

                <Stack spacing={2}>
                    <Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                            <Stack direction="row" alignItems="center" spacing={1}>
                                <FitnessCenterIcon aria-hidden="true" sx={{ fontSize: 20, color: 'text.secondary' }} />
                                <Typography sx={{ fontWeight: 600, fontSize: 15 }}>전체 WOD</Typography>
                            </Stack>
                            <Typography sx={countSx}>
                                {wodStatus.total_wods}
                                <Box component="span" sx={{ fontSize: 13, fontWeight: 400, color: 'text.secondary' }}>
                                    /{wodStatus.max_total_wods}
                                </Box>
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={totalProgress}
                            color={wodStatus.total_wods >= wodStatus.max_total_wods ? 'error' : 'primary'}
                            sx={{ height: 4, borderRadius: '2px', bgcolor: 'divider' }}
                        />
                        {!wodStatus.can_create_wod && (
                            <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                                WOD 개수 제한에 도달했습니다
                            </Typography>
                        )}
                    </Box>

                    <Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                            <Stack direction="row" alignItems="center" spacing={1}>
                                <PublicIcon aria-hidden="true" sx={{ fontSize: 20, color: 'text.secondary' }} />
                                <Typography sx={{ fontWeight: 600, fontSize: 15 }}>공개 WOD</Typography>
                            </Stack>
                            <Typography sx={countSx}>
                                {wodStatus.public_wods}
                                <Box component="span" sx={{ fontSize: 13, fontWeight: 400, color: 'text.secondary' }}>
                                    /{wodStatus.max_public_wods}
                                </Box>
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={publicProgress}
                            color={wodStatus.public_wods >= wodStatus.max_public_wods ? 'error' : 'primary'}
                            sx={{ height: 4, borderRadius: '2px', bgcolor: 'divider' }}
                        />
                        {!wodStatus.can_create_public_wod && (
                            <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                                공개 WOD 개수 제한에 도달했습니다
                            </Typography>
                        )}
                    </Box>

                    {(wodStatus.expiring_soon > 0 || wodStatus.expired_wods > 0) && (
                        <Alert severity="warning" icon={<ScheduleIcon />}>
                            <Stack spacing={1}>
                                {wodStatus.expiring_soon > 0 && (
                                    <Typography variant="body2">
                                        공개 WOD {wodStatus.expiring_soon}개가 3일 이내에 만료됩니다
                                    </Typography>
                                )}
                                {wodStatus.expired_wods > 0 && (
                                    <Typography variant="body2">
                                        WOD {wodStatus.expired_wods}개가 만료되었습니다
                                    </Typography>
                                )}
                            </Stack>
                        </Alert>
                    )}

                    {(!wodStatus.can_create_wod || !wodStatus.can_create_public_wod) && (
                        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                            <Stack direction="row" spacing={1} alignItems="center">
                                <DiamondIcon aria-hidden="true" sx={{ fontSize: 20, color: 'text.secondary' }} />
                                <Typography variant="body2">프리미엄으로 개수 제한을 해제할 수 있습니다</Typography>
                            </Stack>
                            <Button size="small" variant="outlined" onClick={() => setShowUpgradeModal(true)} sx={{ minHeight: 48 }}>
                                업그레이드
                            </Button>
                        </Stack>
                    )}

                    <Divider />
                    <Box>
                        <Typography sx={{ fontWeight: 600, fontSize: 13, mb: 1 }}>사용 가이드</Typography>
                        <Stack spacing={0.5}>
                            <Typography variant="caption" color="text.secondary">
                                기본 사용자: WOD 최대 5개 (공개 3개)
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                공개 WOD는 7일 후 자동 만료
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                프리미엄으로 제한 해제 가능
                            </Typography>
                        </Stack>
                    </Box>
                </Stack>
            </CardContent>

            <MuiPremiumUpgradeModal
                open={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                onUpgrade={() => {
                    setShowUpgradeModal(false);
                    window.alert('프리미엄 업그레이드 기능은 준비 중입니다');
                }}
            />
        </Card>
    );
};

export default MuiWodStatusCard;
