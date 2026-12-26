import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { NAV_ITEMS } from './navItems';
import { wbSize } from '../../theme/constitution';
import { useLocale } from '../../contexts/LocaleContext';

interface BottomTabBarProps {
    currentPage: string;
    onPageChange: (page: string) => void;
}

export default function BottomTabBar({ currentPage, onPageChange }: BottomTabBarProps) {
    const { copy } = useLocale();
    return (
        <Box
            component="nav"
            aria-label="주요 메뉴"
            sx={{
                position: 'fixed',
                left: 0,
                right: 0,
                bottom: 0,
                bgcolor: 'var(--wb-canvas)',
                borderTop: '1px solid var(--wb-border-subtle)',
                pb: 'env(safe-area-inset-bottom, 0px)',
                zIndex: 20,
            }}
        >
            <Box sx={{ display: 'flex', height: wbSize.tabBar }}>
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
                                flex: 1,
                                minWidth: 0,
                                minHeight: 48,
                                px: 0.25,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 0.25,
                                color: active ? 'var(--wb-accent)' : 'var(--wb-text-tertiary)',
                            }}
                        >
                            <Icon fontSize="small" />
                            <Typography sx={{ fontSize: '0.58rem', fontWeight: active ? 700 : 400, whiteSpace: 'nowrap', px: 0.25 }}>
                                {copy.nav[item.id] ?? item.label}
                            </Typography>
                        </ButtonBase>
                    );
                })}
            </Box>
        </Box>
    );
}
