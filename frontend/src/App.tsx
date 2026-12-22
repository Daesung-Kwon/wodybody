import React, { useCallback, useEffect } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import NotificationsIcon from '@mui/icons-material/Notifications';
import {
    BrowserRouter,
    Navigate,
    Outlet,
    Route,
    Routes,
    useLocation,
    useNavigate,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider, useNotifications } from './contexts/NotificationContext';
import MuiLoginPage from './components/MuiLoginPage';
import MuiRegisterPage from './components/MuiRegisterPage';
import MuiPasswordResetPage from './components/MuiPasswordResetPage';
import MuiTodayPage from './components/MuiTodayPage';
import MuiPreferencesPage from './components/MuiPreferencesPage';
import MuiPersonalRecordsPage from './components/MuiPersonalRecordsPage';
import MuiStepBasedCreateProgramPage from './components/MuiStepBasedCreateProgramPage';
import MuiLibraryPage from './components/MuiLibraryPage';
import MuiNotificationsPage from './components/MuiNotificationsPage';
import { isBurnFatHost } from './lib/env';
import MuiAboutPage from './components/MuiAboutPage';
import PremiumFakeDoorPage from './components/PremiumFakeDoorPage';
import RootRoute from './pages/public/RootRoute';
import TermsPage from './pages/public/TermsPage';
import PrivacyPage from './pages/public/PrivacyPage';
import TimerPage from './pages/timer/TimerPage';
import LiveRoomPage from './pages/LiveRoomPage';
import HostCreateRoomPage from './features/live-wod/HostCreateRoomPage';
import HostAttendancePage from './features/live-wod/HostAttendancePage';
import TopBar from './components/shell/TopBar';
import BottomTabBar from './components/shell/BottomTabBar';
import NavRail from './components/shell/NavRail';
import { useWindowClass } from './hooks/useWindowClass';
import { LocaleProvider, useLocale } from './contexts/LocaleContext';
import LangToggle from './components/today/LangToggle';
import { track } from './lib/analytics';

const BurnFatApp = React.lazy(() => import('./pages/BurnFatApp'));
import {
    initNativeShell,
    attachDeepLinkHandler,
    attachPushNotificationTapHandler,
} from './utils/native';

const DemoPage = import.meta.env.DEV
    ? React.lazy(() => import('./components/DemoPage'))
    : null;

const MuiWebSocketDebugger = import.meta.env.DEV
    ? React.lazy(() => import('./components/MuiWebSocketDebugger'))
    : null;

const PAGE_TITLE: Record<string, string> = {
    today: '오늘',
    history: '기록',
    library: '라이브러리',
    create: '라이브러리',
    preferences: '설정',
    notifications: '알림',
    about: '소개',
    burnfat: 'BurnFat',
};

const RequireAuth: React.FC = () => {
    const { user, ready } = useAuth();
    const location = useLocation();
    if (!ready) return null;
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
    return <Outlet />;
};

const GuestOnly: React.FC = () => {
    const { user, ready } = useAuth();
    if (!ready) return null;
    if (user) return <Navigate to="/today" replace />;
    return <Outlet />;
};

const AppShellLayout: React.FC = () => {
    const { unreadCount } = useNotifications();
    const navigate = useNavigate();
    const location = useLocation();
    const windowClass = useWindowClass();
    const expanded = windowClass === 'expanded';
    const { lang, copy, toggle } = useLocale();
    const onToggleLang = () => {
        toggle();
        track('lang_switch');
    };

    useEffect(() => {
        initNativeShell().catch(() => undefined);
        let detachDeep: undefined | (() => void);
        let detachTap: undefined | (() => void);
        attachDeepLinkHandler((path) => navigate(path))
            .then((fn) => { detachDeep = fn; })
            .catch(() => undefined);
        attachPushNotificationTapHandler((data) => {
            const target = data?.deeplink || data?.target;
            if (typeof target === 'string') {
                if (target.includes('burnfat')) navigate(target.startsWith('/') ? target : `/${target}`);
                else if (target.includes('today')) navigate('/today');
                else if (target.includes('history')) navigate('/history');
                else if (target.includes('library')) navigate('/library');
                else if (target.includes('preferences')) navigate('/preferences');
                else navigate('/today');
            } else {
                navigate('/today');
            }
        })
            .then((fn) => { detachTap = fn; })
            .catch(() => undefined);
        return () => {
            detachDeep?.();
            detachTap?.();
        };
    }, [navigate]);

    const rawPage = location.pathname.replace(/^\//, '').split('/')[0] || 'today';
    const page = rawPage === 'create' ? 'library' : rawPage;
    const title = copy.nav[page] ?? PAGE_TITLE[page] ?? copy.pageTitle;
    const onPageChange = (p: string) => navigate(`/${p}`);

    const outlet = (
        <Box
            key={location.pathname}
            className={expanded ? 'wb-route' : 'wb-route wb-route-with-tabbar'}
            sx={{ flex: 1, minWidth: 0, overflowX: 'hidden' }}
        >
            <Outlet />
        </Box>
    );

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', color: 'var(--wb-text)', display: 'flex' }}>
            {expanded ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', width: 96, flexShrink: 0 }}>
                    <Box
                        sx={{
                            height: 56,
                            display: 'grid',
                            placeItems: 'center',
                            fontWeight: 800,
                            borderBottom: '1px solid var(--wb-border-subtle)',
                        }}
                    >
                        W
                    </Box>
                    <NavRail currentPage={page} onPageChange={onPageChange} />
                </Box>
            ) : null}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                {expanded ? (
                    <Box
                        sx={{
                            height: 56,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            px: 2,
                            borderBottom: '1px solid var(--wb-border-subtle)',
                        }}
                    >
                        {page === 'today' ? <LangToggle lang={lang} onToggle={onToggleLang} /> : null}
                        <IconButton
                            aria-label={unreadCount > 0 ? `알림 ${unreadCount}개` : '알림'}
                            onClick={() => navigate('/notifications')}
                            sx={{ color: 'var(--wb-text)' }}
                        >
                            <Badge badgeContent={unreadCount} color="error">
                                {unreadCount > 0 ? <NotificationsIcon /> : <NotificationsNoneOutlinedIcon />}
                            </Badge>
                        </IconButton>
                    </Box>
                ) : (
                    <TopBar
                        title={title}
                        unreadCount={unreadCount}
                        onNotifications={() => navigate('/notifications')}
                        lang={page === 'today' ? lang : undefined}
                        onToggleLang={page === 'today' ? onToggleLang : undefined}
                    />
                )}
                {outlet}
            </Box>
            {!expanded ? (
                <BottomTabBar currentPage={page} onPageChange={onPageChange} />
            ) : null}
            {MuiWebSocketDebugger ? (
                <React.Suspense fallback={null}>
                    <MuiWebSocketDebugger />
                </React.Suspense>
            ) : null}
        </Box>
    );
};

const AppShell: React.FC = () => {
    const { user } = useAuth();
    return (
        <NotificationProvider userId={user?.id}>
            <AppShellLayout />
        </NotificationProvider>
    );
};

const AppRoutes: React.FC = () => {
    const navigate = useNavigate();

    return (
        <Routes>
            <Route path="/premium" element={<PremiumFakeDoorPage />} />
            <Route path="/pricing-test" element={<PremiumFakeDoorPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/" element={<RootRoute />} />
            <Route path="/timer" element={<TimerPage />} />
            <Route path="/r/:code" element={<LiveRoomPage />} />
            <Route path="/host" element={<Navigate to="/host/new" replace />} />
            <Route path="/host/new" element={<HostCreateRoomPage />} />
            <Route path="/host/rooms/:code" element={<HostAttendancePage />} />
            <Route element={<GuestOnly />}>
                <Route
                    path="/login"
                    element={(
                        <MuiLoginPage
                            setUser={() => undefined}
                            goRegister={() => navigate('/register')}
                            goPrograms={() => navigate('/today')}
                            goPasswordReset={() => navigate('/reset-password')}
                        />
                    )}
                />
                <Route path="/register" element={<MuiRegisterPage goLogin={() => navigate('/login')} />} />
                <Route path="/reset-password" element={<MuiPasswordResetPage goLogin={() => navigate('/login')} />} />
                {DemoPage ? (
                    <Route
                        path="/demo"
                        element={(
                            <React.Suspense fallback={<div>로딩 중...</div>}>
                                <DemoPage />
                            </React.Suspense>
                        )}
                    />
                ) : null}
            </Route>

            <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                    <Route path="/today" element={<MuiTodayPage goPreferences={() => navigate('/preferences')} />} />
                    <Route path="/history" element={<MuiPersonalRecordsPage />} />
                    <Route path="/library" element={<MuiLibraryPage />} />
                    <Route
                        path="/create"
                        element={(
                            <MuiStepBasedCreateProgramPage
                                goMy={() => navigate('/library')}
                                goPrograms={() => navigate('/today')}
                            />
                        )}
                    />
                    <Route path="/preferences" element={<MuiPreferencesPage goBack={() => navigate('/today')} />} />
                    <Route path="/notifications" element={<MuiNotificationsPage onBack={() => navigate(-1)} />} />
                    <Route path="/about" element={<MuiAboutPage onBack={() => navigate('/today')} />} />
                </Route>
            </Route>

            <Route
                path="/burnfat/*"
                element={(
                    <React.Suspense fallback={null}>
                        <BurnFatApp />
                    </React.Suspense>
                )}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
};

const AppInner: React.FC = () => {
    const navigate = useNavigate();
    const redirectToLogin = useCallback(() => {
        navigate('/login', { replace: true });
    }, [navigate]);

    return (
        <AuthProvider onRedirectToLogin={redirectToLogin}>
            <AppRoutes />
        </AuthProvider>
    );
};

const App: React.FC = () => (
    <BrowserRouter>
        {isBurnFatHost() ? (
            <React.Suspense fallback={null}>
                <BurnFatApp />
            </React.Suspense>
        ) : (
            <LocaleProvider>
                <AppInner />
            </LocaleProvider>
        )}
    </BrowserRouter>
);

export default App;
