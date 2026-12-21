import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import type { Lang } from '../../lib/locale';

interface LangToggleProps {
    lang: Lang;
    onToggle: () => void;
}

export default function LangToggle({ lang, onToggle }: LangToggleProps) {
    return (
        <ButtonBase
            onClick={onToggle}
            aria-label={lang === 'ko' ? '언어 전환' : 'Switch language'}
            sx={{
                width: 88,
                height: 48,
                minWidth: 88,
                minHeight: 48,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.5,
                color: 'var(--wb-text)',
                fontWeight: 700,
                fontSize: '0.95rem',
            }}
        >
            <Box component="span" sx={{ color: lang === 'ko' ? 'var(--wb-text)' : 'var(--wb-text-tertiary)' }}>
                KO
            </Box>
            <Box component="span" sx={{ color: 'var(--wb-border-strong)' }}>
                /
            </Box>
            <Box component="span" sx={{ color: lang === 'en' ? 'var(--wb-text)' : 'var(--wb-text-tertiary)' }}>
                EN
            </Box>
        </ButtonBase>
    );
}
