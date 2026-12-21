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

function DoneBody({ plan, onClose }: { plan: FakeDoorPlan | null; onClose: () => void }) {
    const follow = plan === 'ai_pt'
        ? 'AI 전담 PT가 열리면 가장 먼저 알려드릴게요.'
        : '스탠다드가 열리면 가장 먼저 알려드릴게요.';
    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--wb-text)' }}>
                신청 완료
            </Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text)' }}>준비 중입니다</Typography>
            <Typography sx={{ mt: 1, color: 'var(--wb-text-secondary)' }}>{follow}</Typography>
            <WbTonalButton fullWidth onClick={onClose} sx={{ mt: 3, bgcolor: 'var(--wb-surface)' }}>
                닫기
            </WbTonalButton>
        </Box>
    );
}

export default function FakeDoorDone({ open, plan, windowClass, onClose }: FakeDoorDoneProps) {
    if (windowClass === 'expanded') {
        return (
            <Dialog open={open} onClose={onClose} aria-labelledby="fakedoor-done-title">
                <Box id="fakedoor-done-title">
                    <DoneBody plan={plan} onClose={onClose} />
                </Box>
            </Dialog>
        );
    }
    return (
        <Drawer
            anchor="bottom"
            open={open}
            onClose={onClose}
            PaperProps={{
                sx: {
                    bgcolor: 'var(--wb-elevated)',
                    borderTop: '1px solid var(--wb-border-strong)',
                    backgroundImage: 'none',
                    boxShadow: 'none',
                },
            }}
        >
            <DoneBody plan={plan} onClose={onClose} />
        </Drawer>
    );
}
