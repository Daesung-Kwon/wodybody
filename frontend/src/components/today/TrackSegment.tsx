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

/** Option A: X-style underline tab. Active indicator stays #F5F5F7 so it does not compete with the #38BDF8 CTA. */
export default function TrackSegment({ track, copy, onChange, disabled }: TrackSegmentProps) {
    return (
        <Box
            role="tablist"
            aria-label={copy.todayWorkout}
            sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                width: '100%',
                height: 48,
                minHeight: 48,
                boxSizing: 'border-box',
                border: 'none',
                borderBottom: '1px solid #2C2C2E',
                borderRadius: 0,
                bgcolor: 'transparent',
                overflow: 'visible',
                mb: 1,
                '@media (max-height: 640px)': { mb: 0, height: 44, minHeight: 44 },
            }}
        >
            {TRACKS.map((id) => {
                const active = id === track;
                return (
                    <ButtonBase
                        key={id}
                        role="tab"
                        aria-selected={active}
                        disabled={disabled}
                        onClick={() => onChange(id)}
                        sx={{
                            position: 'relative',
                            width: '100%',
                            height: 48,
                            minHeight: 48,
                            '@media (max-height: 640px)': { height: 44, minHeight: 44 },
                            px: 0,
                            fontWeight: active ? 700 : 400,
                            color: active ? '#F5F5F7' : '#8B98A5',
                            bgcolor: 'transparent',
                            border: 'none',
                            borderRadius: 0,
                            '&:hover': { bgcolor: 'transparent' },
                        }}
                    >
                        {copy.tracks[id]}
                        {active ? (
                            <Box
                                component="span"
                                aria-hidden
                                data-track-indicator=""
                                sx={{
                                    position: 'absolute',
                                    left: '50%',
                                    bottom: 0,
                                    transform: 'translateX(-50%)',
                                    width: 44,
                                    height: 3,
                                    bgcolor: '#F5F5F7',
                                    borderRadius: '2px 2px 0 0',
                                    pointerEvents: 'none',
                                }}
                            />
                        ) : null}
                    </ButtonBase>
                );
            })}
        </Box>
    );
}
