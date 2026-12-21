import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { SvgMotion } from '../../lib/catalogTypes';

interface MotionGuideProps {
    motion: SvgMotion | undefined;
    startLabel: string;
    endLabel: string;
}

/** 24종 모두 팔·손이 viewBox 밖으로 나가지 않게 여백을 둔다. */
export const MOTION_VIEWBOX = '-4 -14 176 154';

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

export default function MotionGuide({ motion, startLabel, endLabel }: MotionGuideProps) {
    return (
        <Box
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
