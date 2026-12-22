import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import type { ActiveMove } from '../../lib/catalogTypes';
import type { Lang } from '../../lib/locale';
import { compactMeasure } from '../../lib/movementSwap';

interface MovementRowProps {
    move: ActiveMove | null;
    lang: Lang;
    swapBadge: string;
    onOpen?: (slot: number) => void;
    locked?: boolean;
}

export default function MovementRow({ move, lang, swapBadge, onOpen, locked }: MovementRowProps) {
    if (!move) {
        return (
            <Box
                aria-hidden
                sx={{
                    height: 48,
                    borderTop: '1px solid var(--wb-border-subtle)',
                    '@media (max-height: 640px)': { height: 44 },
                }}
            />
        );
    }

    const name = move.name[lang];
    return (
        <ButtonBase
            onClick={() => {
                if (!locked) onOpen?.(move.slot);
            }}
            disabled={locked}
            aria-label={name}
            sx={{
                width: '100%',
                height: 48,
                minHeight: 48,
                '@media (max-height: 640px)': { height: 44, minHeight: 44 },
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                px: 0,
                borderTop: '1px solid var(--wb-border-subtle)',
                color: 'var(--wb-text)',
                justifyContent: 'flex-start',
                textAlign: 'left',
            }}
        >
            <Typography
                sx={{
                    width: 72,
                    flexShrink: 0,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: 'var(--wb-text)',
                }}
            >
                {compactMeasure(move.displayValue, lang)}
            </Typography>
            <Typography
                sx={{
                    flex: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    color: 'var(--wb-text)',
                }}
            >
                {name}
            </Typography>
            {move.swapped ? (
                <Typography sx={{ color: 'var(--wb-text-secondary)', fontSize: '0.8rem', fontWeight: 700, flexShrink: 0 }}>
                    {swapBadge}
                </Typography>
            ) : null}
            <ChevronRightIcon sx={{ color: 'var(--wb-text-tertiary)', flexShrink: 0 }} />
        </ButtonBase>
    );
}
