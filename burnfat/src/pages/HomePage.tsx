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
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <UpdateNoticeDialog />
      <Box
        className="wb-rise"
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          px: { xs: 2, md: 6 },
          py: { xs: 5, md: 10 },
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.15fr) minmax(320px, 0.85fr)' },
          gap: { xs: 4, md: 8 },
          alignItems: 'end',
        }}
      >
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: '0.18em' }}>
            WODYBODY
          </Typography>
          <Typography
            variant="h1"
            component="h1"
            sx={{
              mt: 1,
              fontSize: { xs: '4.25rem', md: '7rem' },
              lineHeight: 0.88,
              letterSpacing: '-0.055em',
              fontWeight: 700,
            }}
          >
            Burn
            <br />
            Fat.
          </Typography>
          <Typography variant="h6" component="p" color="text.secondary" sx={{ mt: 3, maxWidth: 420, fontWeight: 500 }}>
            지인들과 체지방을 겨루는 한 달. 코드만 있으면 들어갑니다.
          </Typography>
          <Box sx={{ mt: 4, maxWidth: 520 }}>
            <PrivacyIncidentBanner />
          </Box>
        </Box>

        <Box
          className="wb-rise"
          component="form"
          onSubmit={handleJoin}
          sx={{
            animationDelay: '80ms',
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            p: { xs: 2.5, sm: 4 },
          }}
        >
          <Typography variant="h5" component="h2" sx={{ letterSpacing: '-0.03em', mb: 2 }}>
            대결방 입장
          </Typography>
          <TextField
            fullWidth
            label="대결 코드"
            placeholder="ABC123"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            sx={{ mb: 2 }}
            inputProps={{ style: { textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 650 } }}
          />
          <Button type="submit" variant="contained" fullWidth size="large" disabled={!code.trim()} sx={{ minHeight: 56 }}>
            입장하기
          </Button>
          <Button
            variant="text"
            fullWidth
            sx={{ mt: 1, minHeight: 44 }}
            onClick={() => navigate(bfPath('/create'))}
          >
            새 대결 만들기
          </Button>
          {!isBurnFatStandalone() ? (
            <Button variant="text" color="inherit" fullWidth sx={{ minHeight: 44 }} onClick={() => navigate('/today')}>
              WODYBODY로
            </Button>
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}
