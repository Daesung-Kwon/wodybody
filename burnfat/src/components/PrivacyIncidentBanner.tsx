import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import { bfPath } from '../lib/paths';

/**
 * BurnFat 메인에 두는 비차단 안내. 모달이 아니며 닫기 버튼이 없다.
 * 30일 이상 남겨 둘 페이지로 연결한다. 이메일·SNS 발송은 하지 않는다.
 *
 * 날짜는 안내 전문(`PrivacyIncidentNoticePage`)과 같은 확인된 값만 쓴다.
 * 2026-02-23 시작, 2026-10-06 및 2026-10-08에 접근을 좁힘.
 */
export const PRIVACY_BANNER_COPY = {
  title: '개인정보 노출 가능성 안내',
  body:
    '인바디 사진과 닉네임이 2026년 2월 23일부터 2026년 10월 6일 및 2026년 10월 8일에 접근을 좁히기 전까지 저장소 권한 설정 때문에 넓게 열려 있었을 수 있습니다. 확인된 제3자 접근은 없습니다.',
  cta: '안내 전문 보기',
} as const;

/** warning.50/200 토큰이 테마에 없어 대비가 확인된 값을 직접 쓴다. */
export const PRIVACY_BANNER_COLORS = {
  fill: '#fff8e1',
  title: '#1d1d1f',
  body: '#6e6e73',
  accent: '#b45309',
} as const;

const keepAllText = {
  wordBreak: 'keep-all',
  overflowWrap: 'break-word',
  maxWidth: '100%',
} as const;

export default function PrivacyIncidentBanner() {
  const navigate = useNavigate();

  return (
    <Box
      role="note"
      sx={{
        mb: 2,
        p: 1.5,
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: PRIVACY_BANNER_COLORS.accent,
        bgcolor: PRIVACY_BANNER_COLORS.fill,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 1,
        wordBreak: 'keep-all',
        overflowWrap: 'break-word',
      }}
    >
      <Typography
        variant="body2"
        sx={{
          ...keepAllText,
          fontWeight: 600,
          color: PRIVACY_BANNER_COLORS.title,
        }}
      >
        {PRIVACY_BANNER_COPY.title}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          ...keepAllText,
          fontWeight: 400,
          color: PRIVACY_BANNER_COLORS.body,
        }}
      >
        {PRIVACY_BANNER_COPY.body}
      </Typography>
      <Button
        size="small"
        variant="outlined"
        color="warning"
        onClick={() => navigate(bfPath('/notice/privacy'))}
        sx={{
          alignSelf: { xs: 'stretch', sm: 'flex-start' },
          minHeight: 44,
          minWidth: 44,
          fontWeight: 600,
        }}
      >
        {PRIVACY_BANNER_COPY.cta}
      </Button>
    </Box>
  );
}
