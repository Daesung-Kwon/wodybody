import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Drawer from '@mui/material/Drawer';
import Typography from '@mui/material/Typography';
import { WbTonalButton } from '../../components/wb/WbButtons';
import type { FakeDoorPlan } from '../../lib/analytics';
import type { WindowClass } from '../../lib/windowClass';
import { LANDING_COPY, type LandingCopy } from './landingCopy';

interface FakeDoorDoneProps {
    open: boolean;
    plan: FakeDoorPlan | null;
    windowClass: WindowClass;
    onClose: () => void;
    copy?: LandingCopy;
}

const modalPaperSx = {
    bgcolor: 'var(--wb-modal-surface)',
    backgroundColor: 'var(--wb-modal-surface)',
    backgroundImage: 'none',
    opacity: 1,
    border: '1px solid var(--wb-modal-border)',
    boxShadow: 'none',
    zIndex: 1400,
} as const;

const modalBackdropSx = {
    backgroundColor: 'var(--wb-modal-scrim)',
    opacity: '1 !important',
    backdropFilter: 'none',
} as const;

function DoneBody({ onClose, copy }: { onClose: () => void; copy: LandingCopy }) {
    return (
        <Box sx={{ p: 3, bgcolor: 'var(--wb-modal-surface)', opacity: 1 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--wb-text)' }}>
                {copy.doneTitle}
            </Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text)' }}>{copy.doneLead}</Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text-secondary)' }}>
                {copy.doneBody}
            </Typography>
            <WbTonalButton fullWidth onClick={onClose} sx={{ mt: 3, bgcolor: 'var(--wb-elevated)' }}>
                {copy.close}
            </WbTonalButton>
        </Box>
    );
}

export default function FakeDoorDone({ open, windowClass, onClose, copy = LANDING_COPY.ko }: FakeDoorDoneProps) {
    if (windowClass === 'expanded') {
        return (
            <Dialog
                open={open}
                onClose={onClose}
                aria-labelledby="fakedoor-done-title"
                slotProps={{
                    backdrop: { sx: modalBackdropSx },
                    paper: { sx: modalPaperSx },
                }}
                sx={{ zIndex: 1400 }}
            >
                <Box id="fakedoor-done-title">
                    <DoneBody onClose={onClose} copy={copy} />
                </Box>
            </Dialog>
        );
    }
    return (
        <Drawer
            anchor="bottom"
            open={open}
            onClose={onClose}
            slotProps={{
                backdrop: { sx: modalBackdropSx },
                paper: { sx: { ...modalPaperSx, borderTop: '1px solid var(--wb-modal-border)' } },
            }}
            sx={{ zIndex: 1400 }}
        >
            <DoneBody onClose={onClose} copy={copy} />
        </Drawer>
    );
}
