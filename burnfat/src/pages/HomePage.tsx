import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bfPath, isBurnFatStandalone } from '../lib/paths';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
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
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.15fr 0.85fr' },
        bgcolor: '#f5f5f7',
      }}
    >
      <UpdateNoticeDialog />
      <Box
        className="wb-rise"
        sx={{
          bgcolor: '#070707',
          color: '#f5f5f7',
          px: { xs: 3, md: 7 },
          py: { xs: 6, md: 8 },
          minHeight: { xs: 'auto', md: '100vh' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <Typography sx={{ letterSpacing: '0.2em', fontSize: '0.75rem', fontWeight: 700, color: '#8e8e93' }}>
          WODYBODY
        </Typography>
        <Typography
          component="h1"
          sx={{
            mt: 2,
            fontSize: { xs: '5.2rem', md: '8.5rem' },
            lineHeight: 0.84,
            letterSpacing: '-0.06em',
            fontWeight: 700,
          }}
        >
          Burn
          <br />
          Fat.
        </Typography>
        <Typography sx={{ mt: 3, maxWidth: 420, fontSize: '1.25rem', color: '#aeaeb2', lineHeight: 1.45 }}>
          지인들과 체지방을 겨루는 한 달. 코드만 있으면 그 방에 들어갑니다.
        </Typography>
      </Box>

      <Box
        className="wb-rise"
        sx={{
          animationDelay: '80ms',
          px: { xs: 3, md: 6 },
          py: { xs: 5, md: 8 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <Typography component="h2" sx={{ fontSize: '2rem', fontWeight: 700, letterSpacing: '-0.04em' }}>
          대결방 입장
        </Typography>
        <Box component="form" onSubmit={handleJoin} sx={{ mt: 3 }}>
          <TextField
            fullWidth
            label="대결 코드"
            placeholder="ABC123"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            sx={{ mb: 2 }}
            inputProps={{ style: { textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '1.25rem', fontWeight: 700 } }}
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={!code.trim()}
            sx={{
              minHeight: 60,
              borderRadius: 999,
              fontSize: '1.1rem',
              fontWeight: 700,
              bgcolor: '#30d158',
              color: '#052e16',
              '&:hover': { bgcolor: '#28c04e' },
            }}
          >
            입장하기
          </Button>
        </Box>
        <Button variant="text" sx={{ mt: 1, minHeight: 44, alignSelf: 'flex-start', px: 0 }} onClick={() => navigate(bfPath('/create'))}>
          새 대결 만들기
        </Button>
        {!isBurnFatStandalone() ? (
          <Button variant="text" color="inherit" sx={{ minHeight: 44, alignSelf: 'flex-start', px: 0 }} onClick={() => navigate('/today')}>
            WODYBODY로
          </Button>
        ) : null}
        <Box sx={{ mt: 4 }}>
          <PrivacyIncidentBanner />
        </Box>
      </Box>
    </Box>
  );
}
