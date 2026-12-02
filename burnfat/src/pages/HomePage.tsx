import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bfPath, isBurnFatStandalone } from '../lib/paths';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import UpdateNoticeDialog from '../components/UpdateNoticeDialog';
import PrivacyIncidentBanner from '../components/PrivacyIncidentBanner';

export default function HomePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (trimmed) navigate(bfPath(`/c/${trimmed}`));
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        py: 6,
      }}
    >
      <UpdateNoticeDialog />
      <Box sx={{ width: '100%', maxWidth: 420 }}>
        <PrivacyIncidentBanner />
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Box
            aria-hidden
            sx={{
              width: 56,
              height: 56,
              mx: 'auto',
              mb: 2,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <LocalFireDepartmentIcon sx={{ fontSize: 30 }} />
          </Box>
          <Typography variant="h4" component="h1">
            BurnFat
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
            체지방 감량 다이어트 챌린지
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: 3 }}>
            <form onSubmit={handleJoin}>
              <TextField
                fullWidth
                label="대결 코드"
                placeholder="예: ABC123"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                sx={{ mb: 2 }}
                inputProps={{ style: { textTransform: 'uppercase' } }}
              />
              <Button type="submit" variant="contained" fullWidth size="large" disabled={!code.trim()}>
                대결방 입장
              </Button>
            </form>
          </CardContent>
        </Card>

        <Button
          variant="outlined"
          fullWidth
          sx={{ mt: 2 }}
          onClick={() => navigate(bfPath('/create'))}
        >
          새 대결 만들기
        </Button>
        {!isBurnFatStandalone() ? (
          <Button variant="text" color="inherit" fullWidth sx={{ mt: 1 }} onClick={() => navigate('/today')}>
            WODYBODY로
          </Button>
        ) : null}
      </Box>
    </Box>
  );
}
