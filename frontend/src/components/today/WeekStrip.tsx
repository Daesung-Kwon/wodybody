import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import type { WeekDay } from '../../lib/workoutProgress';

export default function WeekStrip({ days, labels }: { days: WeekDay[]; labels?: readonly string[] }) {
    return (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 0.5 }}>
            {days.map((day) => (
                <Box key={day.key} sx={{ textAlign: 'center', minWidth: 28 }}>
                    <Box
                        aria-label={`${day.label}${day.count > 0 ? ' 운동함' : ''}${day.isToday ? ' 오늘' : ''}`}
                        sx={{
                            width: 28,
                            height: 28,
                            mx: 'auto',
                            borderRadius: '50%',
                            display: 'grid',
                            placeItems: 'center',
                            bgcolor: day.count > 0 ? 'var(--wb-text)' : 'transparent',
                            color: day.count > 0 ? 'var(--wb-canvas)' : 'var(--wb-text-tertiary)',
                            border: day.count > 0 ? 'none' : '1.5px solid var(--wb-border-strong)',
                            outline: day.isToday ? '2px solid var(--wb-accent)' : 'none',
                            outlineOffset: 2,
                        }}
                    >
                        {day.count > 0 ? <CheckIcon sx={{ fontSize: 16 }} /> : null}
                    </Box>
                    <Typography
                        sx={{
                            display: 'block',
                            mt: 0.75,
                            fontSize: '0.75rem',
                            color: day.isToday ? 'var(--wb-text)' : 'var(--wb-text-tertiary)',
                            fontWeight: day.isToday ? 700 : 500,
                        }}
                    >
                        {labels ? labels[new Date(`${day.key}T12:00:00`).getDay()] : day.label}
                    </Typography>
                </Box>
            ))}
        </Box>
    );
}
