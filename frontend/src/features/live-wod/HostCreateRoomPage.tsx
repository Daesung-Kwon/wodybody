import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { WbPrimaryButton, WbTonalButton } from '../../components/wb/WbButtons';
import PlanASplit from '../../components/liveRoom/PlanASplit';
import { useWindowClass } from '../../hooks/useWindowClass';
import { TRACKS } from '../../lib/catalogTypes';
import { createRoom, LiveWodApiError, type CreateRoomResponse, type WodMode } from '../../lib/liveWodApi';
import { horizontalPadding } from '../../lib/windowClass';
import { dayIndexForNow, poolWodFor } from '../../lib/wodPool';
import { copyTextToClipboard } from './hostCsv';
import { hostManageUrlFor, inviteUrlFor, persistHostKey } from './hostAuth';
import { HOST_COPY, KO_WRAP, START_TIME_PRESETS, TRACK_LABEL, poolDayLabel } from './hostCopy';
import { recordServerNowSample } from './clockSync';

const CTA_HEIGHT = 52;

const fieldSx = {
    width: '100%',
    minHeight: 48,
    boxSizing: 'border-box' as const,
    bgcolor: 'transparent',
    color: '#F5F5F7',
    border: 'none',
    borderBottom: '1px solid #2C2C2E',
    fontSize: 18,
    fontWeight: 700,
    outline: 'none',
    px: 0,
    py: 1,
};

export default function HostCreateRoomPage() {
    const navigate = useNavigate();
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);
    const expanded = windowClass === 'expanded';

    const [title, setTitle] = useState('');
    const [scheduleNote, setScheduleNote] = useState('매일 오전 6:00');
    const [timeOpen, setTimeOpen] = useState(false);
    const [wodMode, setWodMode] = useState<WodMode>('today_auto');
    const [poolDay, setPoolDay] = useState(1);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [created, setCreated] = useState<CreateRoomResponse | null>(null);
    const [copied, setCopied] = useState<string | null>(null);
    const [fallbackText, setFallbackText] = useState<string | null>(null);
    const [leaveWarning, setLeaveWarning] = useState(false);
    const previewDay = wodMode === 'pool_day' ? poolDay : dayIndexForNow();

    const inviteUrl = useMemo(
        () => (created ? inviteUrlFor(created.room_code) : ''),
        [created],
    );
    const hostUrl = useMemo(
        () => (created ? hostManageUrlFor(created.room_code, created.host_token) : ''),
        [created],
    );

    const handleCreate = async () => {
        const name = title.trim();
        if (!name) {
            setError(HOST_COPY.titleRequired);
            return;
        }
        setBusy(true);
        setError(null);
        const requestSentMs = Date.now();
        try {
            const result = await createRoom({
                title: name,
                schedule_note: scheduleNote.trim() || null,
                default_wod_mode: wodMode,
                default_pool_day: wodMode === 'pool_day' ? poolDay : null,
            });
            recordServerNowSample(requestSentMs, Date.now(), result.server_now_ms);
            persistHostKey(result.room_code, result.host_token);
            setCreated(result);
        } catch (err) {
            if (err instanceof LiveWodApiError) {
                recordServerNowSample(requestSentMs, Date.now(), err.serverNowMs);
                setError(err.message);
            } else setError(HOST_COPY.network);
        } finally {
            setBusy(false);
        }
    };

    const copyValue = async (label: string, value: string) => {
        const ok = await copyTextToClipboard(value);
        if (ok) {
            setCopied(label);
            setFallbackText(null);
        } else {
            setFallbackText(value);
        }
    };

    const trackPreview = (
        <Box data-host-track-preview="" sx={{ mt: 2 }}>
            <Typography sx={{ color: '#AEAEB2', fontWeight: 600, mb: 1 }}>{HOST_COPY.previewTracks}</Typography>
            {TRACKS.map((id) => {
                const wod = poolWodFor(previewDay, id);
                return (
                    <Box key={id} sx={{ minHeight: 48, py: 1, borderBottom: '1px solid #2C2C2E' }}>
                        <Typography sx={{ fontWeight: 700 }}>{TRACK_LABEL[id]}</Typography>
                        <Typography sx={{ color: '#AEAEB2', fontSize: 13, ...KO_WRAP }}>
                            {wod ? wod.title.ko : poolDayLabel(previewDay)}
                        </Typography>
                    </Box>
                );
            })}
        </Box>
    );

    const previewPanel = (
        <Box data-host-preview="">
            <Typography sx={{ fontWeight: 700, fontSize: '1.15rem' }}>{HOST_COPY.previewTitle}</Typography>
            {created ? (
                <>
                    <Typography sx={{ color: '#8B98A5', mt: 3, fontSize: 13 }}>{HOST_COPY.inviteLink}</Typography>
                    <Typography sx={{ mt: 0.5, wordBreak: 'break-all' }}>{inviteUrl}</Typography>
                    <Box sx={{ mt: 1 }}>
                        <WbTonalButton
                            onClick={() => void copyValue('invite', inviteUrl)}
                            sx={{ minHeight: 48, width: '100%' }}
                        >
                            {copied === 'invite' ? HOST_COPY.copied : `${HOST_COPY.inviteLink} ${HOST_COPY.copy}`}
                        </WbTonalButton>
                    </Box>
                    <Typography sx={{ color: '#8B98A5', mt: 3, fontSize: 13 }}>{HOST_COPY.hostLink}</Typography>
                    <Typography sx={{ mt: 0.5, wordBreak: 'break-all' }}>{hostUrl}</Typography>
                    <Box sx={{ mt: 1 }}>
                        <WbTonalButton
                            onClick={() => void copyValue('host', hostUrl)}
                            sx={{ minHeight: 48, width: '100%' }}
                        >
                            {copied === 'host' ? HOST_COPY.copied : `${HOST_COPY.hostLink} ${HOST_COPY.copy}`}
                        </WbTonalButton>
                    </Box>
                </>
            ) : (
                <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.previewLinksPending}</Typography>
            )}
            {trackPreview}
        </Box>
    );

    const createForm = (
        <>
            <Typography
                component="h1"
                sx={{ fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.35, mt: 1.5, ...KO_WRAP }}
            >
                <Box component="span" sx={{ display: 'block' }}>
                    {HOST_COPY.headlineLine1}
                </Box>
                <Box component="span" sx={{ display: 'block' }}>
                    {HOST_COPY.headlineLine2}
                </Box>
            </Typography>

            <Box sx={{ mt: 3 }}>
                <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{HOST_COPY.roomName}</Typography>
                <Box
                    component="input"
                    value={title}
                    maxLength={80}
                    aria-label={HOST_COPY.roomName}
                    placeholder={HOST_COPY.roomNamePlaceholder}
                    onChange={(event) => setTitle(event.target.value)}
                    sx={fieldSx}
                />
            </Box>

            <Box sx={{ mt: 2.5 }}>
                <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{HOST_COPY.startTime}</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #2C2C2E' }}>
                    <Box
                        component="input"
                        value={scheduleNote}
                        maxLength={80}
                        aria-label={HOST_COPY.startTime}
                        placeholder={HOST_COPY.startTimePlaceholder}
                        onChange={(event) => setScheduleNote(event.target.value)}
                        sx={{ ...fieldSx, borderBottom: 'none', flex: 1 }}
                    />
                    <IconButton
                        aria-label={HOST_COPY.startTime}
                        onClick={() => setTimeOpen((open) => !open)}
                        sx={{ width: 48, height: 48, color: '#8B98A5' }}
                    >
                        <ExpandMoreIcon />
                    </IconButton>
                </Box>
                {timeOpen
                    ? START_TIME_PRESETS.map((preset) => (
                          <Box
                              key={preset}
                              component="button"
                              type="button"
                              onClick={() => {
                                  setScheduleNote(preset);
                                  setTimeOpen(false);
                              }}
                              sx={{
                                  display: 'block',
                                  width: '100%',
                                  minHeight: 48,
                                  textAlign: 'left',
                                  bgcolor: 'transparent',
                                  color: '#F5F5F7',
                                  border: 'none',
                                  borderBottom: '1px solid #2C2C2E',
                                  fontSize: 16,
                                  cursor: 'pointer',
                              }}
                          >
                              {preset}
                          </Box>
                      ))
                    : null}
            </Box>

            <Box sx={{ mt: 2.5 }}>
                <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{HOST_COPY.todayWorkout}</Typography>
                <Box
                    component="button"
                    type="button"
                    aria-label={HOST_COPY.todayWorkout}
                    onClick={() => setWodMode((mode) => (mode === 'today_auto' ? 'pool_day' : 'today_auto'))}
                    sx={{
                        width: '100%',
                        minHeight: 48,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        bgcolor: 'transparent',
                        color: '#F5F5F7',
                        border: 'none',
                        borderBottom: '1px solid #2C2C2E',
                        px: 0,
                        cursor: 'pointer',
                    }}
                >
                    <Typography sx={{ fontWeight: 700, fontSize: 18 }}>
                        {wodMode === 'today_auto' ? HOST_COPY.todayWorkoutAuto : HOST_COPY.todayWorkoutPool}
                    </Typography>
                    <Typography sx={{ color: '#8B98A5' }}>
                        {wodMode === 'today_auto' ? HOST_COPY.defaultBadge : poolDayLabel(poolDay)}
                    </Typography>
                </Box>
                <Typography sx={{ color: '#8B98A5', fontSize: 13, mt: 1 }}>{HOST_COPY.workoutHelper}</Typography>
                {wodMode === 'pool_day' ? (
                    <Box sx={{ mt: 1.5 }}>
                        <Typography sx={{ color: '#8B98A5', fontSize: 13 }}>{HOST_COPY.poolDay}</Typography>
                        <Box
                            component="select"
                            aria-label={HOST_COPY.poolDay}
                            value={poolDay}
                            onChange={(event) => setPoolDay(Number(event.target.value))}
                            sx={{
                                ...fieldSx,
                                appearance: 'none',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {Array.from({ length: 30 }, (_, index) => index + 1).map((day) => (
                                <option key={day} value={day}>
                                    {poolDayLabel(day)}
                                </option>
                            ))}
                        </Box>
                        <Typography sx={{ color: '#8B98A5', fontSize: 13, mt: 1, ...KO_WRAP }}>
                            {HOST_COPY.poolDayHelper}
                        </Typography>
                    </Box>
                ) : null}
            </Box>

            {error ? (
                <Typography sx={{ color: '#F87171', mt: 2 }}>{error}</Typography>
            ) : null}
        </>
    );

    return (
        <Box
            data-host-create=""
            sx={{
                minHeight: '100dvh',
                bgcolor: '#000000',
                color: '#F5F5F7',
                overflowX: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                ...KO_WRAP,
            }}
        >
            <Box
                sx={{
                    height: 56,
                    minHeight: 56,
                    display: 'flex',
                    alignItems: 'center',
                    px: `${Math.max(0, pad - 8)}px`,
                    gap: 0.5,
                }}
            >
                <IconButton
                    aria-label={HOST_COPY.back}
                    onClick={() => {
                        if (created && copied !== 'host') {
                            setLeaveWarning(true);
                            return;
                        }
                        navigate(-1);
                    }}
                    sx={{ width: 48, height: 48, color: '#F5F5F7' }}
                >
                    <ArrowBackIcon />
                </IconButton>
                <Typography sx={{ fontWeight: 700, fontSize: 18, width: 20, textAlign: 'center' }}>W</Typography>
                <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{HOST_COPY.createTitle}</Typography>
            </Box>

            <Box
                sx={{
                    flex: 1,
                    px: `${pad}px`,
                    pb: created
                        ? 'calc(24px + env(safe-area-inset-bottom, 0px))'
                        : `calc(${CTA_HEIGHT + 72}px + env(safe-area-inset-bottom, 0px))`,
                    maxWidth: expanded ? 1120 : 560,
                    width: '100%',
                    mx: 'auto',
                    boxSizing: 'border-box',
                }}
                data-plan-a-body=""
            >
                {created ? (
                    expanded ? (
                        <PlanASplit
                            expanded
                            main={
                                <Box>
                                    <Typography component="h1" sx={{ fontWeight: 700, fontSize: '1.5rem', mt: 1, ...KO_WRAP }}>
                                        {HOST_COPY.createdTitle}
                                    </Typography>
                                    <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.saveHostLink}</Typography>
                                    <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.hostSavedOnDevice}</Typography>
                                    {leaveWarning ? (
                                        <Typography sx={{ color: '#F5F5F7', mt: 1.5, ...KO_WRAP }}>{HOST_COPY.copyHostBeforeLeave}</Typography>
                                    ) : null}
                                    {fallbackText ? (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography sx={{ color: '#AEAEB2', mb: 1 }}>{HOST_COPY.clipboardFallback}</Typography>
                                            <Box
                                                component="textarea"
                                                readOnly
                                                value={fallbackText}
                                                sx={{
                                                    width: '100%',
                                                    minHeight: 96,
                                                    bgcolor: '#0F0F11',
                                                    color: '#F5F5F7',
                                                    border: '1px solid #2C2C2E',
                                                    p: 1.5,
                                                    boxSizing: 'border-box',
                                                }}
                                            />
                                        </Box>
                                    ) : null}
                                    <Box sx={{ mt: 3 }}>
                                        <WbPrimaryButton
                                            onClick={() => navigate(`/host/rooms/${created.room_code}#host_key=${encodeURIComponent(created.host_token)}`)}
                                            sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}
                                        >
                                            {HOST_COPY.openHost}
                                        </WbPrimaryButton>
                                    </Box>
                                </Box>
                            }
                            side={previewPanel}
                        />
                    ) : (
                    <Box>
                        <Typography component="h1" sx={{ fontWeight: 700, fontSize: '1.5rem', mt: 1, ...KO_WRAP }}>
                            {HOST_COPY.createdTitle}
                        </Typography>
                        <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.saveHostLink}</Typography>
                        <Typography sx={{ color: '#AEAEB2', mt: 1, ...KO_WRAP }}>{HOST_COPY.hostSavedOnDevice}</Typography>
                        {leaveWarning ? (
                            <Typography sx={{ color: '#F5F5F7', mt: 1.5, ...KO_WRAP }}>{HOST_COPY.copyHostBeforeLeave}</Typography>
                        ) : null}

                        <Typography sx={{ color: '#8B98A5', mt: 3, fontSize: 13 }}>{HOST_COPY.inviteLink}</Typography>
                        <Typography sx={{ mt: 0.5, wordBreak: 'break-all' }}>{inviteUrl}</Typography>
                        <Box sx={{ mt: 1 }}>
                            <WbTonalButton
                                onClick={() => void copyValue('invite', inviteUrl)}
                                sx={{ minHeight: 48, width: '100%' }}
                            >
                                {copied === 'invite' ? HOST_COPY.copied : `${HOST_COPY.inviteLink} ${HOST_COPY.copy}`}
                            </WbTonalButton>
                        </Box>

                        <Typography sx={{ color: '#8B98A5', mt: 3, fontSize: 13 }}>{HOST_COPY.hostLink}</Typography>
                        <Typography sx={{ mt: 0.5, wordBreak: 'break-all' }}>{hostUrl}</Typography>
                        <Box sx={{ mt: 1 }}>
                            <WbTonalButton
                                onClick={() => void copyValue('host', hostUrl)}
                                sx={{ minHeight: 48, width: '100%' }}
                            >
                                {copied === 'host' ? HOST_COPY.copied : `${HOST_COPY.hostLink} ${HOST_COPY.copy}`}
                            </WbTonalButton>
                        </Box>

                        {fallbackText ? (
                            <Box sx={{ mt: 2 }}>
                                <Typography sx={{ color: '#AEAEB2', mb: 1 }}>{HOST_COPY.clipboardFallback}</Typography>
                                <Box
                                    component="textarea"
                                    readOnly
                                    value={fallbackText}
                                    sx={{
                                        width: '100%',
                                        minHeight: 96,
                                        bgcolor: '#0F0F11',
                                        color: '#F5F5F7',
                                        border: '1px solid #2C2C2E',
                                        p: 1.5,
                                        boxSizing: 'border-box',
                                    }}
                                />
                            </Box>
                        ) : null}

                        <Box sx={{ mt: 3 }}>
                            <WbPrimaryButton
                                onClick={() => navigate(`/host/rooms/${created.room_code}#host_key=${encodeURIComponent(created.host_token)}`)}
                                sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}
                            >
                                {HOST_COPY.openHost}
                            </WbPrimaryButton>
                        </Box>
                    </Box>
                    )
                ) : expanded ? (
                    <PlanASplit expanded main={createForm} side={previewPanel} />
                ) : (
                    createForm
                )}
            </Box>

            {!created ? (
                <Box
                    sx={{
                        position: 'fixed',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        px: `${pad}px`,
                        pt: 1.5,
                        pb: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                        bgcolor: '#000000',
                        boxSizing: 'border-box',
                    }}
                >
                    <Box sx={{ maxWidth: expanded ? 1120 : 560, mx: 'auto' }}>
                        <WbPrimaryButton
                            disabled={busy}
                            onClick={() => void handleCreate()}
                            sx={{ minHeight: CTA_HEIGHT, height: CTA_HEIGHT }}
                        >
                            {busy ? HOST_COPY.creating : HOST_COPY.createCta}
                        </WbPrimaryButton>
                        <Typography sx={{ color: '#8B98A5', fontSize: 13, textAlign: 'center', mt: 1, wordBreak: 'keep-all' }}>
                            {HOST_COPY.createHelper}
                        </Typography>
                    </Box>
                </Box>
            ) : null}
        </Box>
    );
}
