import type { ReactNode } from 'react';
import Box from '@mui/material/Box';

interface PlanASplitProps {
    expanded: boolean;
    main: ReactNode;
    side: ReactNode;
}

/** expanded(≥840)에서 주 영역 2/3 + 보조 패널 1/3. compact/medium은 호출 측이 1단을 유지한다. */
export default function PlanASplit({ expanded, main, side }: PlanASplitProps) {
    if (!expanded) {
        return (
            <Box data-plan-a-layout="single">
                <Box data-plan-a-main="">{main}</Box>
                <Box data-plan-a-side="" sx={{ mt: 3 }}>
                    {side}
                </Box>
            </Box>
        );
    }

    return (
        <Box
            data-plan-a-layout="expanded"
            sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
                alignItems: 'start',
                columnGap: 0,
            }}
        >
            <Box data-plan-a-main="" sx={{ minWidth: 0, pr: 3 }}>
                {main}
            </Box>
            <Box
                data-plan-a-side=""
                sx={{
                    minWidth: 0,
                    pl: 3,
                    borderLeft: '1px solid #2C2C2E',
                }}
            >
                {side}
            </Box>
        </Box>
    );
}
