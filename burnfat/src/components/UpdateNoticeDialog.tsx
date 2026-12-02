import { useState, useEffect } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';

const NOTICE_VERSION = '2026-04-23-v2'; // 공지 버전 — 내용 바뀌면 여기 변경
const STORAGE_KEY = 'bf_update_notice_dismissed';

function shouldShow(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return true;
    const { version, date } = JSON.parse(stored) as { version: string; date: string };
    // 버전이 다르면 무조건 다시 표시
    if (version !== NOTICE_VERSION) return true;
    // 같은 버전이면 오늘 날짜와 비교
    const today = new Date().toISOString().slice(0, 10);
    return date !== today;
  } catch {
    return true;
  }
}

function dismiss(permanently = false) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: NOTICE_VERSION,
      date: permanently ? '9999-12-31' : today,
    }));
  } catch { /* ignore */ }
}

interface UpdateItem {
  icon: string;
  label: string;
  tag: '신규' | '개선' | '수정';
  tagColor: 'success' | 'default' | 'warning';
  desc: string;
}

const UPDATES: UpdateItem[] = [
  {
    icon: '🤖',
    label: 'AI 체지방 감량 조언',
    tag: '신규',
    tagColor: 'success',
    desc: 'Grok(xAI) 기반 AI가 주간 기록을 분석해 맞춤 조언을 제공합니다.',
  },
  {
    icon: '🏋️',
    label: '주간 라이프스타일 기록',
    tag: '신규',
    tagColor: 'success',
    desc: '주간 기록에 운동 횟수·수면 시간·식단 패턴을 입력하면 AI 조언이 더 개인화됩니다.',
  },
  {
    icon: '📊',
    label: '우승 산식 개선',
    tag: '개선',
    tagColor: 'default',
    desc: '단순 체지방 감소량 → 시작 체지방 대비 상대 감소율(%)로 변경. 시작값이 달라도 공정하게 비교합니다.',
  },
  {
    icon: '📈',
    label: '주간 그래프 개선',
    tag: '개선',
    tagColor: 'default',
    desc: '시작일 인증값이 그래프 기준점으로 표시됩니다. 몸무게 기록 시 체지방↔몸무게 전환 버튼도 생겼습니다.',
  },
  {
    icon: '🔒',
    label: '관리자 PIN 보호',
    tag: '신규',
    tagColor: 'success',
    desc: '대결 생성 시 PIN을 설정하면 순위 공개/잠금을 개설자만 제어할 수 있습니다.',
  },
  {
    icon: '🔓',
    label: '중간 순위 공개 토글',
    tag: '신규',
    tagColor: 'success',
    desc: '종료 인증 완료 전에도 순위를 미리 공개하거나 다시 잠글 수 있습니다.',
  },
  {
    icon: '🔗',
    label: '결과 공유',
    tag: '신규',
    tagColor: 'success',
    desc: '순위 탭 "결과 공유" 버튼으로 메달·감소율·링크가 포함된 텍스트를 클립보드에 복사할 수 있습니다.',
  },
];

export default function UpdateNoticeDialog() {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [open, setOpen] = useState(false);
  const [dontShowToday, setDontShowToday] = useState(false);

  useEffect(() => {
    if (shouldShow()) setOpen(true);
  }, []);

  const handleClose = () => {
    dismiss(dontShowToday);
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      scroll="paper"
      slotProps={{
        transition: { timeout: reduceMotion ? 0 : 280 },
        paper: {
          className: 'bf-sheet',
          sx: { mx: 2, bgcolor: '#141416', color: '#f5f5f7' },
        },
      }}
    >
      <DialogTitle sx={{ pt: 4, px: 3, pb: 0 }}>
        <Typography sx={{ letterSpacing: '0.16em', fontSize: '0.75rem', fontWeight: 700, color: '#8e8e93' }}>
          2026년 4월
        </Typography>
        <Typography
          component="div"
          sx={{ mt: 1, letterSpacing: '-0.05em', fontSize: { xs: '2.4rem', sm: '3rem' }, lineHeight: 0.95, fontWeight: 700, color: '#f5f5f7' }}
        >
          무엇이
          <br />
          바뀌었나.
        </Typography>
        <Typography variant="body2" sx={{ mt: 2, color: '#aeaeb2' }}>
          wodybody와 한 서비스가 되었습니다. 공정한 순위와 주간 기록이 들어왔습니다.
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ px: 3, pt: 3, pb: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {UPDATES.map((item, index) => (
            <Box
              key={item.label}
              sx={{
                py: 1.75,
                borderTop: index === 0 ? 'none' : '1px solid',
                borderColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2 }}>
                <Typography sx={{ fontWeight: 650, letterSpacing: '-0.02em', color: '#f5f5f7' }}>
                  {item.label}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ flexShrink: 0, fontWeight: 700, letterSpacing: '0.04em', color: item.tag === '신규' ? '#30d158' : '#8e8e93' }}
                >
                  {item.tag}
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ mt: 0.5, color: '#aeaeb2' }}>
                {item.desc}
              </Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pt: 1, pb: 2.5, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={dontShowToday}
              onChange={(e) => setDontShowToday(e.target.checked)}
              sx={{ color: '#aeaeb2', '&.Mui-checked': { color: '#30d158' } }}
            />
          }
          label={<Typography variant="body2" sx={{ color: '#aeaeb2' }}>오늘 그만보기</Typography>}
          sx={{ m: 0, minHeight: 44 }}
        />
        <Button
          variant="contained"
          onClick={handleClose}
          sx={{ minWidth: 96, bgcolor: '#f5f5f7', color: '#111', '&:hover': { bgcolor: '#fff' } }}
        >
          확인
        </Button>
      </DialogActions>
    </Dialog>
  );
}
