import Box from '@mui/material/Box';

interface WbSkeletonProps {
    height: number;
    width?: number | string;
    radius?: number;
}

/** 최종 요소와 같은 높이. 애니메이션 없음. */
export default function WbSkeleton({ height, width = '100%', radius = 12 }: WbSkeletonProps) {
    return (
        <Box
            aria-hidden
            sx={{
                height,
                width,
                borderRadius: `${radius}px`,
                bgcolor: 'var(--wb-elevated)',
            }}
        />
    );
}
