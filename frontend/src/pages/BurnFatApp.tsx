import { Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import HomePage from '@burnfat/pages/HomePage';
import CreateChallengePage from '@burnfat/pages/CreateChallengePage';
import ChallengePage from '@burnfat/pages/ChallengePage';
import PrivacyIncidentNoticePage from '@burnfat/pages/PrivacyIncidentNoticePage';
import { burnfatTheme } from '@burnfat/theme/theme';

/**
 * BurnFat tree mounted at /burnfat/* (Capacitor + www.wodybody.com)
 * and at / on burnfat.wodybody.com.
 */
export default function BurnFatApp() {
    const location = useLocation();
    return (
        <ThemeProvider theme={burnfatTheme}>
            <CssBaseline />
            <Box key={location.pathname} className="bf-route">
            <Routes>
                <Route index element={<HomePage />} />
                <Route path="create" element={<CreateChallengePage />} />
                <Route path="notice/privacy" element={<PrivacyIncidentNoticePage />} />
                <Route path="c/:code" element={<ChallengePage />} />
                <Route path="*" element={<HomePage />} />
            </Routes>
            </Box>
        </ThemeProvider>
    );
}
