import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { SvgMotion } from '../../lib/catalogTypes';

interface MotionGuideProps {
    motion: SvgMotion | undefined;
    startLabel: string;
    endLabel: string;
}

function Frame({ paths, viewBox, label }: { paths: string; viewBox: string; label: string }) {
    return (
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box
                component="svg"
                viewBox={viewBox}
                role="img"
                aria-label={label}
                sx={{ width: '100%', height: 88, display: 'block' }}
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
                    <Frame paths={motion.frame1Paths} viewBox={motion.viewBox} label={startLabel} />
                    <Box sx={{ width: '1px', bgcolor: 'var(--wb-elevated)', my: 1.5 }} />
                    <Frame paths={motion.frame2Paths} viewBox={motion.viewBox} label={endLabel} />
                </>
            ) : (
                <Box sx={{ flex: 1 }} />
            )}
        </Box>
    );
}
