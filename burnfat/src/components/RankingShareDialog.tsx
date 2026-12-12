import { useRef, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { toPng } from 'html-to-image';
import type { Challenge, RankingRow } from '../types';

interface Props {
  open: boolean;
  challenge: Challenge;
  ranking: RankingRow[];
  shareUrl: string;
  onClose: () => void;
  onToast: (message: string) => void;
}

function rankLabel(rank: number): string {
  return `${rank}위`;
}

/**
 * Sprint 1 — 랭킹 공유.
 * 공유용 카드(PNG) + 텍스트 복사. 카드에는 Top 3 감소율을 포함한다.
 */
export default function RankingShareDialog({
  open,
  challenge,
  ranking,
  shareUrl,
  onClose,
  onToast,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const top3 = ranking.slice(0, 3);

  const buildShareText = (): string => {
    const lines = [
      'BurnFat 대결 결과',
      challenge.title,
      `${challenge.start_date} ~ ${challenge.end_date}`,
      '',
      ...ranking.map((r) =>
        `${rankLabel(r.rank)} ${r.nickname}  ${r.bodyFatPrivate ? '비공개' : `-${r.reductionRate.toFixed(2)}%`}`
      ),
    ];
    lines.push('', shareUrl);
    return lines.join('\n');
  };

  const handleCopyText = () => {
    navigator.clipboard
      .writeText(buildShareText())
      .then(() => onToast('결과 텍스트가 클립보드에 복사되었습니다'))
      .catch(() => onToast('복사에 실패했습니다. 다시 시도해주세요.'));
  };

  const handleSaveImage = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: '#000000',
        cacheBust: true,
      });
      // Web Share API 로 파일 공유가 가능하면 우선 사용 (모바일).
      const fileName = `burnfat-${challenge.code}.png`;
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: { files: File[] }) => boolean;
        share?: (data: { files: File[]; title?: string }) => Promise<void>;
      };
      if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: `${challenge.title} 대결 결과` });
        onToast('공유 시트를 열었습니다');
      } else {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = dataUrl;
        link.click();
        onToast('결과 이미지를 저장했습니다');
      }
    } catch {
      onToast('이미지 생성에 실패했습니다. 텍스트 복사를 이용해주세요.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3, mx: 2 } }}>
      <DialogTitle sx={{ pb: 1 }}>결과 공유</DialogTitle>
      <DialogContent sx={{ px: 2, py: 1 }}>
        {/* 캡처 대상 카드 */}
        <Box
          ref={cardRef}
          sx={{
            bgcolor: 'background.paper',
            color: 'text.primary',
            borderRadius: '16px',
            border: '1px solid',
            borderColor: 'divider',
            p: 2.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          <Box>
            <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              BurnFat 대결 결과
            </Typography>
            <Typography variant="h6" fontWeight={700} lineHeight={1.25}>
              {challenge.title}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {challenge.start_date} ~ {challenge.end_date}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {top3.map((r) => {
              const isFirst = r.rank === 1;
              return (
                <Box
                  key={r.nickname}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 1.25,
                    py: 1,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 0,
                  }}
                >
                  <Typography
                    component="span"
                    sx={{
                      fontSize: isFirst ? 24 : 20,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      minWidth: 32,
                      color: 'text.primary',
                    }}
                  >
                    {r.rank}
                  </Typography>
                  <Typography
                    sx={{
                      flex: '1 1 auto',
                      minWidth: 0,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {r.nickname}
                  </Typography>
                  <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: r.bodyFatPrivate ? 'text.secondary' : 'success.main' }}>
                    {r.bodyFatPrivate ? '비공개' : `-${r.reductionRate.toFixed(2)}%`}
                  </Typography>
                </Box>
              );
            })}
            {ranking.length > 3 && (
              <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                외 {ranking.length - 3}명
              </Typography>
            )}
          </Box>

          <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
            대결 코드 {challenge.code} · burnfat.wodybody.com
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={onClose} color="inherit">
          닫기
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button
          variant="outlined"
          startIcon={<ContentCopyOutlinedIcon />}
          onClick={handleCopyText}
        >
          텍스트 복사
        </Button>
        <Button
          variant="contained"
          startIcon={<DownloadOutlinedIcon />}
          onClick={handleSaveImage}
          disabled={exporting}
        >
          {exporting ? '생성 중' : '이미지 저장'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
