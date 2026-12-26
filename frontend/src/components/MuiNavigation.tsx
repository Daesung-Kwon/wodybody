import Box from '@mui/material/Box';
import { User } from '../types';
import { useWindowClass } from '../hooks/useWindowClass';
import TopBar from './shell/TopBar';
import BottomTabBar from './shell/BottomTabBar';
import NavRail from './shell/NavRail';

interface MuiNavigationProps {
    user: User;
    currentPage: string;
    onPageChange: (page: string) => void;
    onLogout: () => void;
    onNotifications: () => void;
    unreadCount: number;
}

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

const MuiNavigation: React.FC<MuiNavigationProps> = ({
    currentPage,
    onPageChange,
    onNotifications,
    unreadCount,
}) => {
    const windowClass = useWindowClass();
    const expanded = windowClass === 'expanded';
    const title = PAGE_TITLE[currentPage] || '오늘';

    if (expanded) {
        return (
            <Box sx={{ display: 'flex', minHeight: '100%' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', width: 96 }}>
                    <Box
                        sx={{
                            height: 56,
                            display: 'grid',
                            placeItems: 'center',
                            fontWeight: 700,
                            color: 'var(--wb-text)',
                            borderBottom: '1px solid var(--wb-border-subtle)',
                        }}
                    >
                        W
                    </Box>
                    <NavRail currentPage={currentPage} onPageChange={onPageChange} />
                </Box>
            </Box>
        );
    }

    return (
        <>
            <TopBar
                title={title}
                unreadCount={unreadCount}
                onNotifications={onNotifications}
            />
            <BottomTabBar currentPage={currentPage} onPageChange={onPageChange} />
        </>
    );
};

export default MuiNavigation;
