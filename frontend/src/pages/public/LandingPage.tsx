import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { formatKrwRange } from '../../lib/formatDisplay';
import { track, type FakeDoorPlan } from '../../lib/analytics';
import { useWindowClass } from '../../hooks/useWindowClass';
import { horizontalPadding } from '../../lib/windowClass';
import { WbPrimaryButton, WbTonalButton } from '../../components/wb/WbButtons';
import FakeDoorDone from './FakeDoorDone';
import { useLocale } from '../../contexts/LocaleContext';
import { assignmentDate, dateKey, dayIndexForDate, poolWodFor, readDayOffset, readStoredTrack, wodIdFor, wrapDayIndex } from '../../lib/wodPool';
import { applyStoredSwaps, baseMovesFromWod, compactMeasure, readStoredSwaps } from '../../lib/movementSwap';
import { writeTimerSession } from '../../lib/todaySession';
import type { ActiveMove, PoolWod } from '../../lib/catalogTypes';

function featuredGuestWod(lang: 'ko' | 'en'): { wod: PoolWod; moves: ActiveMove[]; dayKey: string } | null {
    const day = assignmentDate();
    const dayKey = dateKey(day);
    const track = readStoredTrack();
    const dayIndex = wrapDayIndex(dayIndexForDate(day) + readDayOffset(day));
    const wod = poolWodFor(dayIndex, track);
    if (!wod) return null;
    const moves = applyStoredSwaps(
        baseMovesFromWod(wod, lang),
        readStoredSwaps(dayKey, track, wodIdFor(wod)),
        lang,
    );
    return { wod, moves, dayKey };
}

function WodCard({ onStart }: { onStart: () => void }) {
    const { lang, copy } = useLocale();
    const featured = featuredGuestWod(lang);
    if (!featured) {
        return (
            <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2 }}>
                <Typography sx={{ color: 'var(--wb-text)' }}>{copy.empty}</Typography>
            </Box>
        );
    }
    const { wod, moves } = featured;
    return (
        <Box sx={{ bgcolor: 'var(--wb-surface)', borderRadius: '16px', p: 2 }}>
            <Typography sx={{ color: 'var(--wb-text-secondary)', fontWeight: 600 }}>
                {wod.metaLine[lang]}
            </Typography>
            <Typography variant="h4" sx={{ mt: 1, mb: 1.5, fontWeight: 700, color: 'var(--wb-text)' }}>
                {wod.title[lang]}
            </Typography>
            {moves.map((move) => (
                <Box
                    key={`${move.originalId}-${move.movementId}`}
                    sx={{
                        display: 'flex',
                        gap: 2,
                        py: 1.25,
                        borderTop: '1px solid var(--wb-border-subtle)',
                    }}
                >
                    <Typography
                        sx={{
                            width: 72,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            color: 'var(--wb-text)',
                        }}
                    >
                        {compactMeasure(move.displayValue, lang)}
                    </Typography>
                    <Typography sx={{ color: 'var(--wb-text)', wordBreak: lang === 'ko' ? 'keep-all' : 'normal' }}>
                        {move.name[lang]}
                    </Typography>
                </Box>
            ))}
            <WbPrimaryButton startIcon={<PlayArrowIcon />} onClick={onStart} sx={{ mt: 2 }}>
                {lang === 'en' ? "Start today's WOD" : '오늘 WOD 시작하기'}
            </WbPrimaryButton>
            <Box
                component={RouterLink}
                to="/host/new"
                sx={{
                    mt: 1.5,
                    minHeight: 48,
                    width: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'var(--wb-elevated)',
                    color: 'var(--wb-text)',
                    textDecoration: 'none',
                    fontWeight: 600,
                    borderRadius: '12px',
                }}
            >
                {lang === 'en' ? 'Create crew room' : '크루 방 만들기'}
            </Box>
        </Box>
    );
}

function PlanRow({
    name,
    price,
    detail,
    onNotify,
}: {
    name: string;
    price: string;
    detail: string;
    onNotify: () => void;
}) {
    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                py: 2,
                borderBottom: '1px solid var(--wb-border-subtle)',
            }}
        >
            <Box>
                <Typography sx={{ fontWeight: 700, color: 'var(--wb-text)' }}>{name}</Typography>
                <Typography
                    sx={{
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--wb-text)',
                    }}
                >
                    {price}
                </Typography>
                <Typography sx={{ color: 'var(--wb-text-tertiary)', fontSize: '0.875rem' }}>
                    {detail}
                </Typography>
            </Box>
            <WbTonalButton onClick={onNotify} sx={{ flexShrink: 0 }}>
                알림 받기
            </WbTonalButton>
        </Box>
    );
}

export default function LandingPage() {
    const navigate = useNavigate();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';
    const { lang, copy } = useLocale();
    const [plan, setPlan] = useState<FakeDoorPlan | null>(null);
    const today = assignmentDate();

    useEffect(() => {
        track('landing_view');
    }, []);

    const start = () => {
        const featured = featuredGuestWod(lang);
        if (featured) {
            writeTimerSession({
                dateKey: featured.dayKey,
                track: featured.wod.track,
                lang,
                title: featured.wod.title,
                durationMinutes: featured.wod.durationMinutes,
                moves: featured.moves,
            });
        }
        track('start_today_wod');
        navigate('/timer');
    };

    const openPlan = (next: FakeDoorPlan) => {
        track('fakedoor_click', { plan: next });
        setPlan(next);
    };

    const membership = (
        <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: 'var(--wb-text)' }}>
                멤버십
            </Typography>
            <PlanRow
                name="스탠다드"
                price={formatKrwRange(4900, 9900)}
                detail="크루 방과 내 수준에 맞춘 WOD"
                onNotify={() => openPlan('standard')}
            />
            <PlanRow
                name="AI 전담 PT"
                price={formatKrwRange(19900, 29900)}
                detail="내 자세를 보고 실시간으로 코칭"
                onNotify={() => openPlan('ai_pt')}
            />
            <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                <Typography
                    component={RouterLink}
                    to="/terms"
                    sx={{ color: 'var(--wb-text-tertiary)', textDecoration: 'none', minHeight: 48, display: 'inline-flex', alignItems: 'center' }}
                >
                    이용약관
                </Typography>
                <Typography
                    component={RouterLink}
                    to="/privacy"
                    sx={{ color: 'var(--wb-text-tertiary)', textDecoration: 'none', minHeight: 48, display: 'inline-flex', alignItems: 'center' }}
                >
                    개인정보처리방침
                </Typography>
            </Box>
        </Box>
    );

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', color: 'var(--wb-text)' }}>
            <Box
                sx={{
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    px: `${pad}px`,
                    borderBottom: expanded ? '1px solid var(--wb-border-subtle)' : 'none',
                }}
            >
                <Typography sx={{ fontWeight: 800, mr: 1 }}>W</Typography>
                <Typography sx={{ flex: 1, fontWeight: 700 }}>WodyBody</Typography>
                <Typography
                    component={RouterLink}
                    to="/login"
                    sx={{
                        color: 'var(--wb-text)',
                        textDecoration: 'none',
                        minHeight: 48,
                        display: 'inline-flex',
                        alignItems: 'center',
                        fontWeight: 600,
                    }}
                >
                    로그인
                </Typography>
            </Box>

            <Box
                sx={{
                    display: expanded ? 'grid' : 'block',
                    gridTemplateColumns: expanded ? '2fr 1fr' : undefined,
                    minHeight: expanded ? 'calc(100vh - 56px)' : undefined,
                }}
            >
                <Box sx={{ px: `${pad}px`, py: 2 }}>
                    <Typography sx={{ color: 'var(--wb-text-secondary)', fontWeight: 600 }}>
                        {copy.dateLine(today)}
                    </Typography>
                    <Typography variant="h3" component="h1" sx={{ fontWeight: 800, mt: 0.5, mb: 2 }}>
                        {lang === 'en' ? "Today's WOD" : '오늘의 WOD'}
                    </Typography>
                    <WodCard onStart={start} />
                    {!expanded ? <Box sx={{ mt: 3 }}>{membership}</Box> : null}
                </Box>
                {expanded ? (
                    <Box
                        sx={{
                            px: `${pad}px`,
                            py: 2,
                            borderLeft: '1px solid var(--wb-border-subtle)',
                        }}
                    >
                        {membership}
                    </Box>
                ) : null}
            </Box>

            <FakeDoorDone
                open={plan != null}
                plan={plan}
                windowClass={windowClass}
                onClose={() => setPlan(null)}
            />
        </Box>
    );
}
