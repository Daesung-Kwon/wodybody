import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import NotificationsIcon from '@mui/icons-material/Notifications';
import Badge from '@mui/material/Badge';
import { wbSize } from '../../theme/constitution';
import LangToggle from '../today/LangToggle';
import type { Lang } from '../../lib/locale';

interface TopBarProps {
    title: string;
    unreadCount?: number;
    onNotifications?: () => void;
    showBell?: boolean;
    lang?: Lang;
    onToggleLang?: () => void;
}

export default function TopBar({
    title,
    unreadCount = 0,
    onNotifications,
    showBell = true,
    lang,
    onToggleLang,
}: TopBarProps) {
    return (
        <Box
            component="header"
            sx={{
                height: wbSize.topBar,
                display: 'flex',
                alignItems: 'center',
                px: 2,
                bgcolor: 'var(--wb-canvas)',
                borderBottom: '1px solid var(--wb-border-subtle)',
            }}
        >
            <Typography
                component="span"
                sx={{
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    color: 'var(--wb-text)',
                    mr: 1,
                    fontVariantNumeric: 'tabular-nums',
                }}
            >
                W
            </Typography>
            <Typography
                component="h1"
                sx={{
                    flex: 1,
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    color: 'var(--wb-text)',
                }}
            >
                {title}
            </Typography>
            {lang && onToggleLang ? <LangToggle lang={lang} onToggle={onToggleLang} /> : null}
            {showBell ? (
                <IconButton
                    aria-label={unreadCount > 0 ? `알림 ${unreadCount}개` : '알림'}
                    onClick={onNotifications}
                    sx={{ color: 'var(--wb-text)' }}
                >
                    <Badge badgeContent={unreadCount} color="error">
                        {unreadCount > 0 ? <NotificationsIcon /> : <NotificationsNoneOutlinedIcon />}
                    </Badge>
                </IconButton>
            ) : (
                <Box sx={{ width: 48 }} />
            )}
        </Box>
    );
}
