import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { SvgMotion } from '../../lib/catalogTypes';
import {
    isMovementVideoId,
    movementPosterSrc,
    movementVideoSrc,
} from '../../lib/movementVideos';

interface MotionGuideProps {
    motion: SvgMotion | undefined;
    startLabel: string;
    endLabel: string;
    videoId?: string;
    videoLabel?: string;
}

/** 24종 모두 팔·손이 viewBox 밖으로 나가지 않게 여백을 둔다. */
export const MOTION_VIEWBOX = '-4 -14 176 154';

/** 3D 클립(512×704)을 시트 안에서 고정 높이로 보여 레이아웃 이동을 막는다. */
export const MOVEMENT_VIDEO_HEIGHT = 240;

function Frame({ paths, label }: { paths: string; label: string }) {
    return (
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box
                component="svg"
                viewBox={MOTION_VIEWBOX}
                role="img"
                aria-label={label}
                sx={{ width: '100%', height: 88, display: 'block', overflow: 'visible' }}
                dangerouslySetInnerHTML={{ __html: paths }}
            />
            <Typography sx={{ mt: 0.5, color: 'var(--wb-text-secondary)', fontSize: '0.8rem' }}>{label}</Typography>
        </Box>
    );
}

function SvgMotionGuide({
    motion,
    startLabel,
    endLabel,
}: {
    motion: SvgMotion | undefined;
    startLabel: string;
    endLabel: string;
}) {
    return (
        <Box
            data-testid="movement-svg-guide"
            sx={{
                height: 120,
                bgcolor: 'var(--wb-motion-bg)',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'stretch',
                overflow: 'hidden',
            }}
        >
            {motion ? (
                <>
                    <Frame paths={motion.frame1Paths} label={startLabel} />
                    <Box sx={{ width: '1px', bgcolor: 'var(--wb-elevated)', my: 1.5 }} />
                    <Frame paths={motion.frame2Paths} label={endLabel} />
                </>
            ) : (
                <Box sx={{ flex: 1 }} />
            )}
        </Box>
    );
}

export default function MotionGuide({
    motion,
    startLabel,
    endLabel,
    videoId,
    videoLabel,
}: MotionGuideProps) {
    const reduceMotion = usePrefersReducedMotion();
    const resolvedVideoId = isMovementVideoId(videoId) ? videoId : undefined;
    const [videoFailed, setVideoFailed] = useState(false);

    useEffect(() => {
        setVideoFailed(false);
    }, [resolvedVideoId]);

    const showVideo = Boolean(resolvedVideoId) && !reduceMotion && !videoFailed;

    if (showVideo && resolvedVideoId) {
        return (
            <Box
                data-testid="movement-video-stage"
                sx={{
                    height: MOVEMENT_VIDEO_HEIGHT,
                    bgcolor: 'var(--wb-studio-bg)',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Box
                    component="video"
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    poster={movementPosterSrc(resolvedVideoId)}
                    aria-label={videoLabel}
                    onError={() => setVideoFailed(true)}
                    sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        display: 'block',
                        bgcolor: 'var(--wb-studio-bg)',
                    }}
                >
                    <source
                        src={movementVideoSrc(resolvedVideoId)}
                        type="video/mp4"
                        onError={() => setVideoFailed(true)}
                    />
                </Box>
            </Box>
        );
    }

    return <SvgMotionGuide motion={motion} startLabel={startLabel} endLabel={endLabel} />;
}
