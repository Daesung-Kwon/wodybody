import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { TRACKS, type TrackId } from '../../lib/catalogTypes';
import type { TodayCopy } from '../../lib/todayCopy';

interface TrackSegmentProps {
    track: TrackId;
    copy: TodayCopy;
    onChange: (track: TrackId) => void;
    disabled?: boolean;
}

export default function TrackSegment({ track, copy, onChange, disabled }: TrackSegmentProps) {
    return (
        <Box
            role="tablist"
            aria-label={copy.todayWorkout}
            sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                height: 50,
                border: '1px solid var(--wb-border-strong)',
                borderRadius: '12px',
                overflow: 'hidden',
                mb: 1,
                '@media (max-height: 620px)': { mb: 0.5 },
            }}
        >
            {TRACKS.map((id, index) => {
                const active = id === track;
                return (
                    <ButtonBase
                        key={id}
                        role="tab"
                        aria-selected={active}
                        disabled={disabled}
                        onClick={() => onChange(id)}
                        sx={{
                            height: 48,
                            minHeight: 48,
                            fontWeight: active ? 700 : 600,
                            color: active ? 'var(--wb-text)' : 'var(--wb-text-secondary)',
                            bgcolor: active ? 'var(--wb-elevated)' : 'transparent',
                            borderLeft: index === 0 ? 'none' : '1px solid var(--wb-border-strong)',
                        }}
                    >
                        {copy.tracks[id]}
                    </ButtonBase>
                );
            })}
        </Box>
    );
}
