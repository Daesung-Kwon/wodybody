import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { ParticipantWithSubmissions } from '../types';
import type { WeeklyLog } from '../types';
import { canViewWeeklyLogBodyFat } from '../lib/bodyFatVisibility';

// 참가자 선은 포인트·상태·본문색 6종과 점선으로만 구분한다. 8색 장식 팔레트는 쓰지 않는다.

// Sprint 1 a11y: 색약/흑백 인쇄 사용자를 위해 라인을 색상만이 아니라
// 점선/실선 스타일로도 구분한다. 시리즈 색과 함께 순환한다.
export const CHART_LINE_DASHES = [
  '0',        // 실선
  '6 3',      // 긴 점선
  '2 3',      // 짧은 점선
  '8 3 2 3',  // 일점쇄선
  '1 4',      // 도트
  '10 4',     // 더 긴 점선
  '4 2 1 2',  // 촘촘한 쇄선
  '12 3 3 3', // 긴 쇄선
];

interface Props {
  participants: ParticipantWithSubmissions[];
  logsByParticipant: Record<string, WeeklyLog[]>;
}

export default function AllParticipantsChart({ participants, logsByParticipant }: Props) {
  const theme = useTheme();
  const series = [
    theme.palette.primary.main,
    theme.palette.text.primary,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    theme.palette.text.secondary,
  ];
  const allWeeks = new Set<number>();
  for (const logs of Object.values(logsByParticipant)) {
    for (const l of logs) {
      if (l.body_fat_rate != null && canViewWeeklyLogBodyFat(l.id)) allWeeks.add(l.week_no);
    }
  }
  const weekList = Array.from(allWeeks).sort((a, b) => a - b);

  const data = weekList.map((weekNo) => {
    const point: Record<string, string | number> = { week: `${weekNo}주`, weekNo };
    participants.forEach((p) => {
      const logs = logsByParticipant[p.id] || [];
      const log = logs.find((l) => l.week_no === weekNo);
      if (log?.body_fat_rate != null && canViewWeeklyLogBodyFat(log.id)) {
        point[p.nickname] = Number(log.body_fat_rate);
      }
    });
    return point;
  });

  const hasData = data.some((d) => {
    return participants.some((p) => d[p.nickname] != null);
  });

  if (!hasData || data.length === 0) {
    return (
      <Box sx={{ py: 8, textAlign: 'center' }}>
        <Typography color="text.secondary">참가자들의 주간 기록이 없습니다.</Typography>
      </Box>
    );
  }

  // a11y: 차트를 보지 못하는 사용자를 위한 요약 대체 텍스트.
  const chartAlt = `${participants.length}명 참가자의 주차별 체지방률 추이 꺾은선 그래프. ${weekList.length}개 주차 기록.`;

  return (
    <Box sx={{ width: '100%', height: 280 }} role="img" aria-label={chartAlt}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
          <XAxis dataKey="week" tick={{ fontSize: 13, fill: theme.palette.text.secondary }} />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => `${Number(v).toFixed(1)}%`}
            tick={{ fontSize: 13, fill: theme.palette.text.secondary }}
            width={52}
          />
          <Tooltip
            formatter={(value) => [`${value ?? ''}%`, '체지방률']}
            labelFormatter={(label) => label}
          />
          <Legend />
          {participants.map((p, idx) => (
            <Line
              key={p.id}
              type="monotone"
              dataKey={p.nickname}
              stroke={series[idx % series.length]}
              strokeDasharray={CHART_LINE_DASHES[idx % CHART_LINE_DASHES.length]}
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}
