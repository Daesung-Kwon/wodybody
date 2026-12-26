import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { NAV_ITEMS } from './navItems';
import { wbSize } from '../../theme/constitution';
import { useLocale } from '../../contexts/LocaleContext';

interface NavRailProps {
    currentPage: string;
    onPageChange: (page: string) => void;
}

export default function NavRail({ currentPage, onPageChange }: NavRailProps) {
    const { copy } = useLocale();
    return (
        <Box
            component="nav"
            aria-label="주요 메뉴"
            sx={{
                width: wbSize.navRail,
                flexShrink: 0,
                bgcolor: 'var(--wb-canvas)',
                borderRight: '1px solid var(--wb-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                pt: 1,
                gap: 0.5,
            }}
        >
            {NAV_ITEMS.map((item) => {
                const active = currentPage === item.id;
                const Icon = active ? item.Filled : item.Outlined;
                return (
                    <ButtonBase
                        key={item.id}
                        onClick={() => onPageChange(item.id)}
                        aria-label={copy.nav[item.id] ?? item.label}
                        aria-current={active ? 'page' : undefined}
                        sx={{
                            minHeight: 64,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 0.5,
                            color: active ? 'var(--wb-accent)' : 'var(--wb-text-tertiary)',
                            borderLeft: active ? '2px solid var(--wb-accent)' : '2px solid transparent',
                        }}
                    >
                        <Icon fontSize="small" />
                        <Typography sx={{ fontSize: '0.7rem', fontWeight: active ? 700 : 400 }}>
                            {copy.nav[item.id] ?? item.label}
                        </Typography>
                    </ButtonBase>
                );
            })}
        </Box>
    );
}
