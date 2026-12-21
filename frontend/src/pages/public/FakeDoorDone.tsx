import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Drawer from '@mui/material/Drawer';
import Typography from '@mui/material/Typography';
import { WbTonalButton } from '../../components/wb/WbButtons';
import type { FakeDoorPlan } from '../../lib/analytics';
import type { WindowClass } from '../../lib/windowClass';

interface FakeDoorDoneProps {
    open: boolean;
    plan: FakeDoorPlan | null;
    windowClass: WindowClass;
    onClose: () => void;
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

function DoneBody({ onClose }: { onClose: () => void }) {
    return (
        <Box sx={{ p: 3, bgcolor: 'var(--wb-modal-surface)', opacity: 1 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--wb-text)' }}>
                관심 등록 완료
            </Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text)' }}>현재 준비 중인 기능입니다</Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text-secondary)' }}>
                정식 출시 시 WodyBody 홈에서 가장 먼저 안내해 드릴게요. 별도 개인정보는 수집하지 않습니다.
            </Typography>
            <WbTonalButton fullWidth onClick={onClose} sx={{ mt: 3, bgcolor: 'var(--wb-elevated)' }}>
                닫기
            </WbTonalButton>
        </Box>
    );
}

export default function FakeDoorDone({ open, windowClass, onClose }: FakeDoorDoneProps) {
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
                    <DoneBody onClose={onClose} />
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
            <DoneBody onClose={onClose} />
        </Drawer>
    );
}
