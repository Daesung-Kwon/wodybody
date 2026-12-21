import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { getMovement, resolveSvgMotion } from '../../lib/catalog';
import type { CatalogMovement, MovementSwap } from '../../lib/catalogTypes';
import { resolveMovementVideoId } from '../../lib/movementVideos';
import { visibleSwaps } from '../../lib/movementSwap';
import type { Lang } from '../../lib/locale';
import { demoSearchUrl, equipmentLabel, type TodayCopy } from '../../lib/todayCopy';
import type { WindowClass } from '../../lib/windowClass';
import MotionGuide from './MotionGuide';
import AltRow from './AltRow';

interface MovementSheetProps {
    movement: CatalogMovement;
    lang: Lang;
    copy: TodayCopy;
    windowClass: WindowClass;
    onClose: () => void;
    onSwap: (swap: MovementSwap) => void;
    currentMovementIds: readonly string[];
}

export default function MovementSheet({
    movement,
    lang,
    copy,
    windowClass,
    onClose,
    onSwap,
    currentMovementIds,
}: MovementSheetProps) {
    const expanded = windowClass === 'expanded';
    const medium = windowClass === 'medium';
    const motion = resolveSvgMotion(movement);
    const videoId = resolveMovementVideoId(movement);
    const cues = movement.cues[lang];
    const demoUrl = demoSearchUrl(movement.demoQuery[lang]);

    const sheet = (
        <Box
            role="presentation"
            onClick={onClose}
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 50,
                bgcolor: 'var(--wb-modal-scrim)',
                display: 'flex',
                justifyContent: expanded ? 'flex-end' : 'center',
                alignItems: expanded ? 'stretch' : 'flex-end',
            }}
        >
            <Box
                role="dialog"
                aria-modal="true"
                aria-labelledby="movement-sheet-title"
                onClick={(event) => event.stopPropagation()}
                sx={{
                    bgcolor: 'var(--wb-surface)',
                    color: 'var(--wb-text)',
                    width: expanded ? 440 : '100%',
                    maxWidth: expanded ? 440 : medium ? 560 : '100%',
                    height: expanded ? '100%' : 'auto',
                    maxHeight: expanded ? '100%' : '92vh',
                    overflowY: 'auto',
                    borderTopLeftRadius: expanded ? 0 : '20px',
                    borderTopRightRadius: expanded ? 0 : '20px',
                    borderLeft: expanded ? '1px solid var(--wb-border-strong)' : 'none',
                    px: 2,
                    pt: expanded ? 2 : 1,
                    pb: expanded ? 3 : 'calc(16px + env(safe-area-inset-bottom, 0px))',
                }}
            >
                {!expanded ? (
                    <Box sx={{ display: 'grid', placeItems: 'center', mb: 1 }}>
                        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'var(--wb-border-strong)' }} />
                    </Box>
                ) : null}
                <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 48 }}>
                    <Typography id="movement-sheet-title" sx={{ flex: 1, fontWeight: 800, fontSize: '1.35rem' }}>
                        {movement.name[lang]}
                    </Typography>
                    <IconButton
                        aria-label={copy.close}
                        onClick={onClose}
                        sx={{ width: 48, height: 48, color: 'var(--wb-text)' }}
                    >
                        <CloseIcon />
                    </IconButton>
                </Box>
                <MotionGuide
                    motion={motion}
                    startLabel={copy.startFrame}
                    endLabel={copy.endFrame}
                    videoId={videoId}
                    videoLabel={movement.name[lang]}
                />
                <Box
                    component="a"
                    href={demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        minHeight: 48,
                        mt: 0.5,
                        color: 'var(--wb-text)',
                        textDecoration: 'underline',
                        fontWeight: 600,
                    }}
                >
                    {copy.demo}
                </Box>
                <Typography sx={{ minHeight: 28, color: 'var(--wb-text)', lineHeight: 1.4, wordBreak: 'keep-all', overflowWrap: 'break-word' }}>{cues[0]}</Typography>
                <Typography sx={{ minHeight: 28, color: 'var(--wb-text)', lineHeight: 1.4, wordBreak: 'keep-all', overflowWrap: 'break-word' }}>{cues[1]}</Typography>
                <Typography sx={{ mt: 2, mb: 0.5, color: 'var(--wb-text-secondary)', fontWeight: 600 }}>
                    {copy.noGear}
                </Typography>
                {visibleSwaps(movement.swaps, currentMovementIds).map((swap) => {
                    const target = getMovement(swap.targetId);
                    if (!target) return null;
                    return (
                        <AltRow
                            key={swap.targetId}
                            name={target.name[lang]}
                            gear={equipmentLabel(target.equipment, lang)}
                            reason={swap.reason[lang]}
                            action={copy.swapAction}
                            onSwap={() => onSwap(swap)}
                        />
                    );
                })}
            </Box>
        </Box>
    );

    return createPortal(sheet, document.body);
}
