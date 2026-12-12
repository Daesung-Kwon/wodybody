import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/AddOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import type { ParticipantWithSubmissions } from '../types';
import { canViewSubmissionBodyFat, formatBodyFatPercent } from '../lib/bodyFatVisibility';

interface ParticipantsTabProps {
  /**
   * 대결방 코드. 인증 이미지 표시를 내린 뒤(2026-10-19, 사진 미수집) 이 컴포넌트에서는 쓰지 않는다.
   * 호출부 호환을 위해 prop 은 유지.
   */
  challengeCode: string;
  participants: ParticipantWithSubmissions[];
  /** 전 참가자의 종료 인증이 끝났는지 — 종료 인증 값 노출 여부를 결정. */
  allEndComplete: boolean;
  onAuthStart: (p: ParticipantWithSubmissions) => void;
  onAuthEnd: (p: ParticipantWithSubmissions) => void;
  onOpenBasicInfo: (p: ParticipantWithSubmissions) => void;
  /** 사진 표시 제거 후 이 컴포넌트에서는 쓰지 않는다. 호출부 호환을 위해 유지. */
  onToast: (msg: string) => void;
}

/**
 * Sprint 3 Phase B — ChallengePage Tab 0 (참가자 / 인증) 의 카드 목록.
 * 닉네임 순으로 보여 준다. 체지방 숫자로 줄을 세우면 가린 값이 순서로 드러난다.
 */
export default function ParticipantsTab({
  participants,
  allEndComplete,
  onAuthStart,
  onAuthEnd,
  onOpenBasicInfo,
}: ParticipantsTabProps) {
  const participantsWithRank = [...participants].sort((a, b) =>
    a.nickname.localeCompare(b.nickname, 'ko')
  );

  return (
    <Box sx={{ px: 2, pt: 2 }}>
      {participantsWithRank.map((p) => {
        return (
          <Card key={p.id} sx={{ mb: 2 }}>
            <CardContent sx={{ p: 2 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 24 }}>
                    ·
                  </Typography>
                  <Typography fontWeight={600}>{p.nickname}</Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Tooltip title="기본정보 수정">
                    <IconButton
                      size="small"
                      onClick={() => onOpenBasicInfo(p)}
                      sx={{ p: 0.5, minWidth: 44, minHeight: 44 }}
                      aria-label={`${p.nickname} 기본정보 수정`}
                    >
                      <EditOutlinedIcon sx={{ fontSize: 24 }} />
                    </IconButton>
                  </Tooltip>
                  {!p.submissions.some((s) => s.type === 'start') && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddIcon sx={{ fontSize: 16 }} />}
                      onClick={() => onAuthStart(p)}
                      sx={{ minHeight: 48, px: 1.5, fontSize: '0.9375rem' }}
                    >
                      시작일 인증
                    </Button>
                  )}
                  {!p.submissions.some((s) => s.type === 'end') && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddIcon sx={{ fontSize: 20 }} />}
                      onClick={() => onAuthEnd(p)}
                      sx={{ minHeight: 48, px: 1.5, fontSize: '0.9375rem', color: 'text.primary' }}
                    >
                      종료일 인증
                    </Button>
                  )}
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
                {[...p.submissions]
                  .sort((a, b) => (a.type === 'start' ? 0 : 1) - (b.type === 'start' ? 0 : 1))
                  .map((s) => {
                    if (s.type === 'end' && !allEndComplete) {
                      return (
                        <Box
                          key={s.id}
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <Typography variant="body2" color="text.secondary">
                            종료: <span style={{ opacity: 0.7 }}>인증 완료</span>
                          </Typography>
                        </Box>
                      );
                    }
                    return (
                      <Box
                        key={s.id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ flex: '1 1 auto', minWidth: 0 }}
                        >
                          {s.type === 'start' ? '시작' : '종료'}: 체지방률{' '}
                          <strong>
                            {formatBodyFatPercent(
                              s.body_fat_rate,
                              canViewSubmissionBodyFat(s.id)
                            )}
                          </strong>
                        </Typography>
                        {/* 인증 사진 표시는 내렸다 (2026-10-19 결정: 숫자만, 사진 미수집). 기존 파일은 삭제 절차 대상. */}
                      </Box>
                    );
                  })}
              </Box>
            </CardContent>
          </Card>
        );
      })}
      {participants.length === 0 && (
        <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
          아직 참가자가 없습니다. 위에서 닉네임을 입력해 참가하세요.
        </Typography>
      )}
    </Box>
  );
}
