import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

interface AltRowProps {
    name: string;
    gear: string;
    reason: string;
    action: string;
    onSwap: () => void;
}

export default function AltRow({ name, gear, reason, action, onSwap }: AltRowProps) {
    return (
        <ButtonBase
            onClick={onSwap}
            aria-label={`${name} ${action}`}
            sx={{
                width: '100%',
                minHeight: 56,
                height: 56,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 0,
                borderTop: '1px solid var(--wb-border-subtle)',
                color: 'var(--wb-text)',
                justifyContent: 'flex-start',
                textAlign: 'left',
            }}
        >
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                    sx={{
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {name}
                    <Box component="span" sx={{ ml: 1, color: 'var(--wb-text-secondary)', fontWeight: 500, fontSize: '0.85rem' }}>
                        {gear}
                    </Box>
                </Typography>
                <Typography
                    sx={{
                        color: 'var(--wb-text-secondary)',
                        fontSize: '0.75rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {reason}
                </Typography>
            </Box>
            <ChevronRightIcon sx={{ color: 'var(--wb-text-tertiary)' }} />
        </ButtonBase>
    );
}
