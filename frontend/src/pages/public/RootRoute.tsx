import { Navigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import { useAuth } from '../../contexts/AuthContext';
import WbSkeleton from '../../components/wb/WbSkeleton';
import LandingPage from './LandingPage';

export default function RootRoute() {
    const { user, ready } = useAuth();
    if (!ready) {
        return (
            <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', p: 2 }}>
                <WbSkeleton height={56} />
                <Box sx={{ mt: 2 }}>
                    <WbSkeleton height={280} radius={16} />
                </Box>
            </Box>
        );
    }
    if (user) return <Navigate to="/today" replace />;
    return <LandingPage />;
}
