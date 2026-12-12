import React, { useState, useEffect, useRef } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
    Box,
    Typography,
    Button,
    Stack,
    Dialog,
    DialogContent,
    DialogActions,
} from './common/MuiComponents';
import {
    PlayArrowOutlined as PlayArrowIcon,
    PauseOutlined as PauseIcon,
    RefreshOutlined as RefreshIcon,
    CloseOutlined as CloseIcon,
    CheckCircle as CheckCircleIcon,
    TimerOutlined as TimerIcon,
    FitnessCenterOutlined as FitnessCenterIcon,
} from '@mui/icons-material';
import { ConstitutionFade } from '@burnfat/theme/motion';

interface MuiWorkoutTimerProps {
    onComplete: (completionTime: number) => void;
    onCancel: () => void;
    programTitle: string;
}

const MuiWorkoutTimer: React.FC<MuiWorkoutTimerProps> = ({
    onComplete,
    onCancel,
    programTitle
}) => {
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const [time, setTime] = useState<number>(0);
    const [isRunning, setIsRunning] = useState<boolean>(false);
    const [isPaused, setIsPaused] = useState<boolean>(false);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const toggleTimer = () => {
        if (!isRunning) {
            setIsRunning(true);
            setIsPaused(false);
        } else {
            setIsPaused(!isPaused);
        }
    };

    const resetTimer = () => {
        setIsRunning(false);
        setIsPaused(false);
        setTime(0);
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }
    };

    const completeWorkout = () => {
        setIsRunning(false);
        setIsPaused(false);
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }
        onComplete(time);
    };

    const cancelWorkout = () => {
        resetTimer();
        onCancel();
    };

    const formatTime = (seconds: number): string => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    useEffect(() => {
        if (isRunning && !isPaused) {
            intervalRef.current = setInterval(() => {
                setTime(prevTime => prevTime + 1);
            }, 1000);
        } else if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [isRunning, isPaused]);

    const statusText = (() => {
        if (!isRunning && time === 0) return '운동을 시작하려면 시작 버튼을 누르세요';
        if (isRunning && !isPaused) return '운동 진행 중';
        if (isPaused) return '일시정지 중';
        return '운동 완료. 기록을 저장하세요';
    })();

    const StatusIcon = !isRunning && time === 0
        ? TimerIcon
        : isRunning && !isPaused
            ? FitnessCenterIcon
            : isPaused
                ? PauseIcon
                : CheckCircleIcon;

    const showComplete = isRunning || time > 0;
    const primaryLabel = !isRunning && time === 0 ? '시작' : '완료';
    const primaryAction = !isRunning && time === 0 ? toggleTimer : completeWorkout;

    return (
        <Dialog
            open
            onClose={cancelWorkout}
            maxWidth="sm"
            fullWidth
            slots={{ transition: ConstitutionFade }}
            slotProps={{
                transition: { timeout: reduceMotion ? 0 : { enter: 200, exit: 150 } },
                paper: {
                    sx: {
                        borderRadius: '20px',
                        bgcolor: 'background.elevated',
                        color: 'text.primary',
                        backgroundImage: 'none',
                        border: '1px solid',
                        borderColor: 'divider',
                        mx: 2,
                    },
                },
            }}
        >
            <DialogContent sx={{ textAlign: 'center', pt: 3, px: 2 }}>
                <Stack direction="row" alignItems="center" justifyContent="center" spacing={1}>
                    <FitnessCenterIcon aria-hidden="true" sx={{ fontSize: 24, color: 'text.secondary' }} />
                    <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>
                        {programTitle}
                    </Typography>
                </Stack>
                <Typography sx={{ mt: 1, fontSize: 16, color: 'text.secondary' }}>
                    {!isRunning && time === 0 ? '운동을 시작하세요' : statusText}
                </Typography>

                <Typography
                    component="p"
                    aria-live="polite"
                    sx={{
                        mt: 3,
                        mb: 2,
                        fontSize: 64,
                        fontWeight: 700,
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'text.primary',
                        letterSpacing: '-0.03em',
                    }}
                >
                    {formatTime(time)}
                </Typography>

                {!isRunning && time === 0 && (
                    <Stack direction="row" spacing={1} justifyContent="center" alignItems="center" sx={{ mb: 2 }}>
                        <StatusIcon aria-hidden="true" sx={{ fontSize: 20, color: 'text.secondary' }} />
                        <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>
                            {statusText}
                        </Typography>
                    </Stack>
                )}
            </DialogContent>

            <DialogActions sx={{ flexDirection: 'column', gap: 1.5, p: 2, pt: 0 }}>
                <Button
                    variant="contained"
                    fullWidth
                    startIcon={!showComplete ? <PlayArrowIcon /> : <CheckCircleIcon />}
                    onClick={primaryAction}
                    sx={{ minHeight: 48, fontWeight: 700 }}
                >
                    {primaryLabel}
                </Button>
                {isRunning && (
                    <Button
                        variant="outlined"
                        fullWidth
                        startIcon={isPaused ? <PlayArrowIcon /> : <PauseIcon />}
                        onClick={toggleTimer}
                        sx={{ minHeight: 48 }}
                    >
                        {isPaused ? '재개' : '일시정지'}
                    </Button>
                )}
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, width: '100%' }}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={resetTimer}
                        disabled={time === 0}
                        sx={{ minHeight: 48 }}
                    >
                        리셋
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<CloseIcon />}
                        onClick={cancelWorkout}
                        sx={{ minHeight: 48 }}
                    >
                        취소
                    </Button>
                </Box>
            </DialogActions>
        </Dialog>
    );
};

export default MuiWorkoutTimer;
