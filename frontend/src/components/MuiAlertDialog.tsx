import React from 'react';
import {
    Dialog, DialogContent, DialogActions,
    Button, Typography, Box, Stack
} from './common/MuiComponents';
import {
    CheckCircle as CheckCircleIcon,
    ErrorOutlined as ErrorIcon,
    WarningAmberOutlined as WarningIcon,
    InfoOutlined as InfoIcon
} from '@mui/icons-material';

interface MuiAlertDialogProps {
    open: boolean;
    onClose: () => void;
    title?: string;
    message: string;
    type?: 'success' | 'error' | 'warning' | 'info';
    confirmText?: string;
    showCancel?: boolean;
    cancelText?: string;
}

const MuiAlertDialog: React.FC<MuiAlertDialogProps> = ({
    open,
    onClose,
    title,
    message,
    type = 'info',
    confirmText = '확인',
    showCancel = false,
    cancelText = '취소'
}) => {
    const getIcon = () => {
        switch (type) {
            case 'success':
                return <CheckCircleIcon sx={{ color: 'success.main' }} />;
            case 'error':
                return <ErrorIcon sx={{ color: 'error.main' }} />;
            case 'warning':
                return <WarningIcon sx={{ color: 'warning.main' }} />;
            default:
                return <InfoIcon sx={{ color: 'info.main' }} />;
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
        >
            <Box sx={{ px: 3, pt: 3 }}>
                <Stack direction="row" alignItems="center" spacing={1.5}>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>{getIcon()}</Box>
                    <Typography variant="h6" component="h2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {title || (type === 'success' ? '성공' : type === 'error' ? '오류' : type === 'warning' ? '경고' : '알림')}
                    </Typography>
                </Stack>
            </Box>

            <DialogContent sx={{ p: 3 }}>
                <Typography variant="body1" sx={{ whiteSpace: 'pre-line', color: 'text.primary' }}>
                    {message}
                </Typography>
            </DialogContent>

            <DialogActions sx={{
                p: 2,
                borderTop: '1px solid',
                borderColor: 'divider',
            }}>
                <Stack direction="row" spacing={2} width="100%" justifyContent="flex-end">
                    {showCancel && (
                        <Button
                            onClick={onClose}
                            variant="outlined"
                            sx={{ borderRadius: 2 }}
                        >
                            {cancelText}
                        </Button>
                    )}
                    <Button
                        onClick={onClose}
                        variant="contained"
                        color={type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'primary'}
                        sx={{ borderRadius: 2 }}
                    >
                        {confirmText}
                    </Button>
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default MuiAlertDialog;
