import React, { useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
    AppBar,
    Toolbar,
    Typography,
    IconButton,
    Badge,
    Drawer,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Avatar,
    Box,
    Divider,
    Button,
    Stack,
} from './common/MuiComponents';
import {
    Notifications as NotificationsIcon,
    FitnessCenter as FitnessCenterIcon,
    Person as PersonIcon,
    Settings as SettingsIcon,
    Help as HelpIcon,
    ExitToApp as LogoutIcon,
    Home as HomeIcon,
    Timer as TimerIcon,
    TrendingUp as TrendingUpIcon,
    Info as InfoIcon,
    DarkMode as DarkModeIcon,
    LightMode as LightModeIcon,
} from '@mui/icons-material';
import { User } from '../types';
import { useTheme } from '../theme/ThemeProvider';
import WodyBodyLogo from './WodyBodyLogo';

interface MuiNavigationProps {
    user: User;
    currentPage: string;
    onPageChange: (page: string) => void;
    onLogout: () => void;
    onNotifications: () => void;
    unreadCount: number;
}

// 드로어 메뉴 중 실제 라우트(App.tsx)가 연결된 항목
const ROUTED_DRAWER_ITEMS = new Set<string>(['about']);

const MuiNavigation: React.FC<MuiNavigationProps> = ({
    user,
    currentPage,
    onPageChange,
    onLogout,
    onNotifications,
    unreadCount,
}) => {
    const { isDarkMode, toggleTheme } = useTheme();
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const [drawerOpen, setDrawerOpen] = useState(false);

    const toggleDrawer = () => {
        setDrawerOpen(!drawerOpen);
    };

    const menuItems = [
        { id: 'today', label: '오늘', icon: <HomeIcon /> },
        { id: 'history', label: 'History', icon: <TrendingUpIcon /> },
        { id: 'library', label: 'Library', icon: <FitnessCenterIcon /> },
        { id: 'preferences', label: '설정', icon: <SettingsIcon /> },
        { id: 'burnfat', label: 'BurnFat', icon: <TimerIcon /> },
    ];

    const drawerItems = [
        { id: 'profile', label: '프로필 설정', icon: <PersonIcon /> },
        { id: 'about', label: '서비스 소개', icon: <InfoIcon /> },
        { id: 'settings', label: '설정', icon: <SettingsIcon /> },
        { id: 'help', label: '도움말', icon: <HelpIcon /> },
    ];

    return (
        <>
            {/* 상단 네비게이션 바 */}
            <AppBar
                position="sticky"
                sx={{
                    zIndex: 1100,
                    backgroundColor: 'rgba(7, 7, 7, 0.78)',
                    color: '#f5f5f7',
                    backdropFilter: 'saturate(180%) blur(20px)',
                    WebkitBackdropFilter: 'saturate(180%) blur(20px)',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    '@media (prefers-reduced-transparency: reduce)': {
                        backgroundColor: '#070707',
                        backdropFilter: 'none',
                        WebkitBackdropFilter: 'none',
                    },
                }}
            >
                <Toolbar sx={{ px: { xs: 2, md: 3 }, minHeight: 64 }}>
                    {/* 햄버거 메뉴 */}
                    <IconButton
                        edge="start"
                        color="inherit"
                        onClick={toggleDrawer}
                        aria-label="프로필 메뉴"
                        aria-expanded={drawerOpen}
                        sx={{ mr: 1 }}
                    >
                        <Avatar
                            sx={{
                                width: 40,
                                height: 40,
                                bgcolor: 'primary.main',
                                fontSize: '1.2rem',
                                fontWeight: 'bold',
                            }}
                        >
                            {user.name.charAt(0)}
                        </Avatar>
                    </IconButton>

                    {/* 브랜드 로고 */}
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <WodyBodyLogo variant="simple" size="small" onDark />
                    </Box>

                    {/* 알림 버튼 */}
                    <IconButton
                        color="inherit"
                        onClick={onNotifications}
                        aria-label={unreadCount > 0 ? `알림 ${unreadCount}개` : '알림'}
                    >
                        <Badge badgeContent={unreadCount} color="error">
                            <NotificationsIcon sx={{ color: '#f5f5f7' }} />
                        </Badge>
                    </IconButton>
                </Toolbar>

                {/* 하단 탭 네비게이션 */}
                <Box sx={{ px: { xs: 2, md: 3 }, pb: 1 }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                            overflowX: 'auto',
                            '&::-webkit-scrollbar': { display: 'none' },
                            scrollbarWidth: 'none',
                        }}
                    >
                        {menuItems.map((item) => (
                            <Button
                                key={item.id}
                                variant="text"
                                onClick={() => onPageChange(item.id)}
                                startIcon={item.icon}
                                aria-current={currentPage === item.id ? 'page' : undefined}
                                sx={{
                                    minWidth: 'auto',
                                    minHeight: 44,
                                    px: 2,
                                    py: 1,
                                    borderRadius: 999,
                                    textTransform: 'none',
                                    fontWeight: currentPage === item.id ? 700 : 500,
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                    color: currentPage === item.id ? '#f5f5f7' : 'rgba(245,245,247,0.62)',
                                    bgcolor: currentPage === item.id ? 'rgba(10,132,255,0.28)' : 'transparent',
                                    '&:hover': {
                                        bgcolor: currentPage === item.id ? 'rgba(10,132,255,0.36)' : 'rgba(255,255,255,0.06)',
                                    },
                                }}
                            >
                                {item.label}
                            </Button>
                        ))}
                    </Stack>
                </Box>
            </AppBar>

            {/* 사이드 드로어 */}
            <Drawer
                anchor="left"
                open={drawerOpen}
                onClose={toggleDrawer}
                sx={{ zIndex: 1100 }}
                slotProps={{
                    transition: reduceMotion
                        ? { timeout: 0 }
                        : {
                            easing: {
                                enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
                                exit: 'cubic-bezier(0.4, 0, 1, 1)',
                            },
                            timeout: { enter: 420, exit: 240 },
                        },
                    paper: {
                        sx: {
                            width: 340,
                            backgroundColor: '#111113',
                            color: '#f5f5f7',
                            '& .MuiListItemIcon-root': { color: '#f5f5f7' },
                            '& .MuiListItemText-primary': { color: '#f5f5f7' },
                        },
                    },
                }}
            >
                {/* 드로어 헤더 */}
                <Box
                    sx={{
                        p: 3,
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Avatar
                            sx={{
                                width: 48,
                                height: 48,
                                bgcolor: 'primary.main',
                                color: 'primary.contrastText',
                                fontSize: '1.25rem',
                                fontWeight: 700,
                            }}
                        >
                            {user.name.charAt(0)}
                        </Avatar>
                        <Box>
                            <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.1, color: '#f5f5f7' }}>
                                {user.name}
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#8e8e93' }}>
                                크로스핏 애호가
                            </Typography>
                        </Box>
                    </Stack>
                </Box>

                {/* 드로어 메뉴 */}
                <List sx={{ pt: 2 }}>
                    {drawerItems.map((item) => (
                        <ListItem key={item.id} disablePadding>
                            <ListItemButton
                                onClick={() => {
                                    // 라우트가 있는 메뉴만 이동 (profile/settings/help 는 아직 페이지 없음 → /today 리다이렉트 방지)
                                    if (ROUTED_DRAWER_ITEMS.has(item.id)) {
                                        onPageChange(item.id);
                                    }
                                    toggleDrawer();
                                }}
                                sx={{ px: 3, py: 1.5 }}
                            >
                                <ListItemIcon sx={{ minWidth: 40 }}>
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.label}
                                    primaryTypographyProps={{
                                        fontWeight: 500,
                                    }}
                                />
                            </ListItemButton>
                        </ListItem>
                    ))}

                    {/* 테마 토글 */}
                    <ListItem disablePadding>
                        <ListItemButton
                            onClick={() => {
                                toggleTheme();
                                toggleDrawer();
                            }}
                            sx={{ px: 3, py: 1.5 }}
                        >
                            <ListItemIcon sx={{ minWidth: 40 }}>
                                {isDarkMode ? <LightModeIcon /> : <DarkModeIcon />}
                            </ListItemIcon>
                            <ListItemText
                                primary={isDarkMode ? '라이트 모드' : '다크 모드'}
                                primaryTypographyProps={{
                                    fontWeight: 500,
                                }}
                            />
                        </ListItemButton>
                    </ListItem>
                </List>

                <Divider sx={{ my: 2 }} />

                {/* 로그아웃 버튼 */}
                <Box sx={{ p: 2 }}>
                    <Button
                        fullWidth
                        variant="outlined"
                        color="error"
                        startIcon={<LogoutIcon />}
                        onClick={() => {
                            onLogout();
                            toggleDrawer();
                        }}
                        sx={{
                            py: 1.5,
                            borderRadius: 2,
                            fontWeight: 500,
                        }}
                    >
                        로그아웃
                    </Button>
                </Box>
            </Drawer>
        </>
    );
};

export default MuiNavigation;
