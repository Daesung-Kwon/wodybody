import Button, { type ButtonProps } from '@mui/material/Button';
import { wbSize } from '../../theme/constitution';

export function WbPrimaryButton(props: ButtonProps) {
    return (
        <Button
            variant="contained"
            fullWidth
            {...props}
            sx={{
                minHeight: wbSize.primaryButton,
                fontSize: '1.05rem',
                fontWeight: 700,
                bgcolor: 'var(--wb-accent)',
                color: 'var(--wb-accent-contrast)',
                boxShadow: 'none',
                '&:hover': { bgcolor: 'var(--wb-accent)', boxShadow: 'none' },
                ...((props.sx as object) || {}),
            }}
        />
    );
}

export function WbTonalButton(props: ButtonProps) {
    return (
        <Button
            variant="contained"
            {...props}
            sx={{
                minHeight: wbSize.secondaryButton,
                bgcolor: 'var(--wb-elevated)',
                color: 'var(--wb-text)',
                boxShadow: 'none',
                '&:hover': { bgcolor: 'var(--wb-elevated)', boxShadow: 'none' },
                ...((props.sx as object) || {}),
            }}
        />
    );
}

export function WbOutlineButton(props: ButtonProps) {
    return (
        <Button
            variant="outlined"
            {...props}
            sx={{
                minHeight: wbSize.secondaryButton,
                color: 'var(--wb-text)',
                borderColor: 'var(--wb-border-strong)',
                ...((props.sx as object) || {}),
            }}
        />
    );
}
