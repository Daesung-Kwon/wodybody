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
    NotificationsOutlined as NotificationsIcon,
    FitnessCenterOutlined as FitnessCenterOutlinedIcon,
    FitnessCenter as FitnessCenterIcon,
    PersonOutlined as PersonIcon,
    SettingsOutlined as SettingsOutlinedIcon,
    Settings as SettingsIcon,
    HelpOutlined as HelpIcon,
    LogoutOutlined as LogoutIcon,
    HomeOutlined as HomeOutlinedIcon,
    Home as HomeIcon,
    TimerOutlined as TimerOutlinedIcon,
    Timer as TimerIcon,
    TrendingUpOutlined as TrendingUpOutlinedIcon,
    TrendingUp as TrendingUpIcon,
    InfoOutlined as InfoIcon,
    DarkModeOutlined as DarkModeIcon,
    LightModeOutlined as LightModeIcon,
} from '@mui/icons-material';
import { User } from '../types';
import { useTheme } from '../theme/ThemeProvider';
import WodyBodyLogo from './WodyBodyLogo';
import { ConstitutionFade } from '@burnfat/theme/motion';

interface MuiNavigationProps {
    user: User;
    currentPage: string;
    onPageChange: (page: string) => void;
    onLogout: () => void;
    onNotifications: () => void;
    unreadCount: number;
}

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
        { id: 'today', label: '오늘', outlined: <HomeOutlinedIcon />, filled: <HomeIcon /> },
        { id: 'history', label: '기록', outlined: <TrendingUpOutlinedIcon />, filled: <TrendingUpIcon /> },
        { id: 'library', label: '라이브러리', outlined: <FitnessCenterOutlinedIcon />, filled: <FitnessCenterIcon /> },
        { id: 'preferences', label: '설정', outlined: <SettingsOutlinedIcon />, filled: <SettingsIcon /> },
        { id: 'burnfat', label: 'BurnFat', outlined: <TimerOutlinedIcon />, filled: <TimerIcon /> },
    ];

    const drawerItems = [
        { id: 'profile', label: '프로필 설정', icon: <PersonIcon /> },
        { id: 'about', label: '서비스 소개', icon: <InfoIcon /> },
        { id: 'settings', label: '설정', icon: <SettingsOutlinedIcon /> },
        { id: 'help', label: '도움말', icon: <HelpIcon /> },
    ];

    return (
        <>
            <AppBar position="sticky" sx={{ zIndex: 1100 }}>
                <Toolbar sx={{ px: 2, minHeight: 56 }}>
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
                                width: 32,
                                height: 32,
                                bgcolor: 'background.elevated',
                                color: 'text.primary',
                                fontSize: '0.875rem',
                                fontWeight: 700,
                                border: '1px solid',
                                borderColor: 'divider',
                            }}
                        >
                            {user.name.charAt(0)}
                        </Avatar>
                    </IconButton>

                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <WodyBodyLogo variant="simple" size="small" />
                    </Box>

                    <IconButton
                        color="inherit"
                        onClick={onNotifications}
                        aria-label={unreadCount > 0 ? `알림 ${unreadCount}개` : '알림'}
                    >
                        <Badge badgeContent={unreadCount} color="error">
                            <NotificationsIcon />
                        </Badge>
                    </IconButton>
                </Toolbar>

                <Box
                    aria-label="주요 메뉴"
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                        height: 56,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    {menuItems.map((item) => {
                        const active = currentPage === item.id;
                        return (
                            <Button
                                key={item.id}
                                onClick={() => onPageChange(item.id)}
                                aria-current={active ? 'page' : undefined}
                                sx={{
                                    minWidth: 0,
                                    width: '100%',
                                    height: 56,
                                    minHeight: 56,
                                    px: 0.5,
                                    py: 0,
                                    borderRadius: 0,
                                    flexDirection: 'column',
                                    gap: '2px',
                                    color: active ? 'text.primary' : 'text.secondary',
                                    fontWeight: active ? 700 : 600,
                                    fontSize: 12,
                                    lineHeight: 1.2,
                                    position: 'relative',
                                    '& .MuiButton-startIcon': { m: 0 },
                                    '&::after': active
                                        ? {
                                            content: '""',
                                            position: 'absolute',
                                            left: 12,
                                            right: 12,
                                            bottom: 0,
                                            height: 2,
                                            bgcolor: 'primary.main',
                                        }
                                        : undefined,
                                }}
                            >
                                <Box
                                    component="span"
                                    aria-hidden="true"
                                    sx={{
                                        color: active ? 'primary.main' : 'text.secondary',
                                        display: 'flex',
                                        '& .MuiSvgIcon-root': { fontSize: 24 },
                                    }}
                                >
                                    {active ? item.filled : item.outlined}
                                </Box>
                                {item.label}
                            </Button>
                        );
                    })}
                </Box>
            </AppBar>

            <Drawer
                anchor="left"
                open={drawerOpen}
                onClose={toggleDrawer}
                slots={{ transition: ConstitutionFade }}
                slotProps={{
                    transition: {
                        timeout: reduceMotion ? 0 : { enter: 200, exit: 150 },
                    },
                    paper: {
                        sx: {
                            width: 320,
                            maxWidth: '100%',
                            backgroundColor: 'background.elevated',
                        },
                    },
                }}
                sx={{ zIndex: 1200 }}
            >
                <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" alignItems="center" spacing={2}>
                        <Avatar
                            sx={{
                                width: 48,
                                height: 48,
                                bgcolor: 'background.paper',
                                color: 'text.primary',
                                border: '1px solid',
                                borderColor: 'divider',
                                fontSize: '1.25rem',
                                fontWeight: 700,
                            }}
                        >
                            {user.name.charAt(0)}
                        </Avatar>
                        <Box>
                            <Typography variant="h6">{user.name}님</Typography>
                            <Typography variant="body2" color="text.secondary">
                                크로스핏 애호가
                            </Typography>
                        </Box>
                    </Stack>
                </Box>

                <List sx={{ pt: 1 }}>
                    {drawerItems.map((item) => (
                        <ListItem key={item.id} disablePadding>
                            <ListItemButton
                                onClick={() => {
                                    if (ROUTED_DRAWER_ITEMS.has(item.id)) {
                                        onPageChange(item.id);
                                    }
                                    toggleDrawer();
                                }}
                                sx={{ px: 2, minHeight: 48 }}
                            >
                                <ListItemIcon sx={{ minWidth: 40, color: 'text.secondary' }}>
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.label}
                                    primaryTypographyProps={{ fontWeight: 600 }}
                                />
                            </ListItemButton>
                        </ListItem>
                    ))}

                    <ListItem disablePadding>
                        <ListItemButton
                            onClick={() => {
                                toggleTheme();
                                toggleDrawer();
                            }}
                            sx={{ px: 2, minHeight: 48 }}
                        >
                            <ListItemIcon sx={{ minWidth: 40, color: 'text.secondary' }}>
                                {isDarkMode ? <LightModeIcon /> : <DarkModeIcon />}
                            </ListItemIcon>
                            <ListItemText
                                primary={isDarkMode ? '라이트 모드' : '다크 모드'}
                                primaryTypographyProps={{ fontWeight: 600 }}
                            />
                        </ListItemButton>
                    </ListItem>
                </List>

                <Divider sx={{ my: 2 }} />

                <Box sx={{ p: 2 }}>
                    <Button
                        fullWidth
                        variant="outlined"
                        startIcon={<LogoutIcon />}
                        onClick={() => {
                            onLogout();
                            toggleDrawer();
                        }}
                        sx={{ minHeight: 48, fontWeight: 600 }}
                    >
                        로그아웃
                    </Button>
                </Box>
            </Drawer>
        </>
    );
};

export default MuiNavigation;
