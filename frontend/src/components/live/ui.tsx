import React, { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { TextFieldProps } from '@mui/material/TextField';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import type { LiveDivision } from '../../types/live';
import { divisionLabel } from './copy';
import { haptic } from './haptics';
import { radius, space, tokens } from './tokens';

const reset: CSSProperties = {
    fontFamily: 'inherit',
    letterSpacing: 0,
    boxShadow: 'none',
    WebkitTapHighlightColor: 'transparent',
};

export function LiveButton({
    children,
    onClick,
    disabled,
    point,
    hero,
    danger,
    ariaLabel,
}: {
    children: React.ReactNode;
    onClick: () => void;
    disabled?: boolean;
    point?: boolean;
    hero?: boolean;
    danger?: boolean;
    ariaLabel?: string;
}): React.ReactElement {
    const filled = Boolean(point) && !disabled;
    const color = filled
        ? tokens.actionLabel
        : disabled
            ? tokens.text.disabled
            : danger
                ? tokens.error
                : tokens.text.primary;
    const background = filled ? tokens.action : disabled && point ? tokens.bg.elevated : 'transparent';
    const borderColor = danger ? tokens.border.strong : disabled ? tokens.border.subtle : tokens.border.strong;
    return (
        <button
            type="button"
            className="live-press"
            onClick={onClick}
            disabled={disabled}
            aria-label={ariaLabel}
            data-point={filled ? 'fill' : undefined}
            style={{
                ...reset,
                minHeight: hero ? 72 : space.s48,
                width: '100%',
                padding: `0 ${space.s16}px`,
                borderRadius: radius.control,
                border: filled ? 'none' : `1px solid ${borderColor}`,
                background,
                color,
                fontSize: hero ? 17 : 17,
                fontWeight: 700,
                cursor: disabled ? 'default' : 'pointer',
                opacity: 1,
            }}
        >
            {children}
        </button>
    );
}

export function LiveIconButton({
    label,
    onClick,
    children,
}: {
    label: string;
    onClick: () => void;
    children: React.ReactNode;
}): React.ReactElement {
    return (
        <button
            type="button"
            className="live-press"
            aria-label={label}
            onClick={onClick}
            style={{
                ...reset,
                width: space.s48,
                height: space.s48,
                minWidth: space.s48,
                minHeight: space.s48,
                padding: 0,
                border: 'none',
                borderRadius: radius.control,
                background: 'transparent',
                color: tokens.text.primary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: '0 0 auto',
                cursor: 'pointer',
            }}
        >
            {children}
        </button>
    );
}

export function LiveMark(): React.ReactElement {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: space.s8, flex: '0 0 auto' }}>
            <span
                aria-hidden="true"
                style={{
                    width: 8,
                    height: 8,
                    borderRadius: radius.pill,
                    background: tokens.live,
                }}
            />
            <span style={{ color: tokens.live, fontSize: 13, fontWeight: 700, letterSpacing: 0, lineHeight: 1.4 }}>
                LIVE
            </span>
        </span>
    );
}

export function LiveErrorCard({
    title,
    reason,
    onRetry,
}: {
    title: string;
    reason: string;
    onRetry: () => void;
}): React.ReactElement {
    return (
        <section role="alert" style={cardStyle()}>
            <ErrorOutline aria-hidden="true" style={{ fontSize: 32, color: tokens.error }} />
            <p style={textStyle(17, 700, tokens.error, 8)}>{title}</p>
            <p style={textStyle(15, 400, tokens.text.secondary, 8)}>{reason}</p>
            <div style={{ marginTop: space.s16 }}>
                <LiveButton onClick={onRetry}>다시 시도</LiveButton>
            </div>
        </section>
    );
}

export function LiveEmpty({
    title,
    detail,
    hint,
}: {
    title: string;
    detail: string;
    hint: string;
}): React.ReactElement {
    return (
        <div>
            <p style={textStyle(17, 700, tokens.text.primary, 0)}>{title}</p>
            <p style={textStyle(15, 400, tokens.text.secondary, 8)}>{detail}</p>
            <p style={textStyle(13, 400, tokens.text.muted, 8)}>{hint}</p>
        </div>
    );
}

export function LiveLoading({ onRetry }: { onRetry: () => void }): React.ReactElement {
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        const timer = window.setTimeout(() => setSlow(true), 3000);
        return () => window.clearTimeout(timer);
    }, []);
    return (
        <div role="status" aria-live="polite" aria-busy={slow ? undefined : true} style={{ display: 'flex', flexDirection: 'column', gap: space.s12 }}>
            <section style={{ ...cardStyle(), minHeight: 160, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <p style={textStyle(15, 400, tokens.text.muted, 0)}>불러오는 중</p>
                {slow && (
                    <div style={{ marginTop: space.s16 }}>
                        <LiveButton onClick={onRetry}>다시 시도</LiveButton>
                    </div>
                )}
            </section>
            <div aria-hidden="true" style={{ ...cardStyle(), minHeight: 72 }} />
            <div aria-hidden="true" style={{ ...cardStyle(), minHeight: 180 }} />
        </div>
    );
}

export function DivisionPicker({
    value,
    onChange,
}: {
    value: LiveDivision;
    onChange: (value: LiveDivision) => void;
}): React.ReactElement {
    return (
        <div role="group" aria-label="디비전" style={{ display: 'flex', gap: space.s8 }}>
            {(['rx', 'scaled'] as const).map((item) => {
                const selected = value === item;
                return (
                    <button
                        key={item}
                        type="button"
                        className="live-press live-state"
                        aria-pressed={selected}
                        onClick={() => {
                            if (!selected) haptic('selection');
                            onChange(item);
                        }}
                        style={{
                            ...reset,
                            flex: 1,
                            minHeight: space.s48,
                            borderRadius: radius.control,
                            border: `${selected ? 2 : 1}px solid ${selected ? tokens.text.primary : tokens.border.subtle}`,
                            background: 'transparent',
                            color: selected ? tokens.text.primary : tokens.text.secondary,
                            fontWeight: selected ? 700 : 600,
                            fontSize: 16,
                            cursor: 'pointer',
                        }}
                    >
                        {divisionLabel(item)}
                    </button>
                );
            })}
        </div>
    );
}

const menuPaperSx = {
    bgcolor: tokens.bg.elevated,
    color: tokens.text.primary,
    border: `1px solid ${tokens.border.subtleElevated}`,
    boxShadow: 'none',
        backgroundImage: 'none',
    borderRadius: `${radius.control}px`,
};

export const fieldSx = {
    '& .MuiInputBase-root': {
        color: tokens.text.primary,
        backgroundColor: tokens.bg.surface,
        borderRadius: `${radius.control}px`,
        minHeight: space.s48,
        fontSize: 16,
    },
    '& .MuiInputBase-input': { color: tokens.text.primary, fontSize: 16 },
    '& .MuiInputLabel-root': { color: tokens.text.secondary, fontSize: 15 },
    '& .MuiInputLabel-root.Mui-focused': { color: tokens.text.primary },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.border.strong },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: tokens.border.strong },
    '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: tokens.text.primary,
        borderWidth: 2,
    },
    '& .MuiSvgIcon-root': { color: tokens.text.secondary, fontSize: 24 },
    '& .MuiFormHelperText-root': { color: tokens.text.muted, fontSize: 13, letterSpacing: 0 },
};

export function LiveField(props: TextFieldProps): React.ReactElement {
    return (
        <TextField
            fullWidth
            variant="outlined"
            sx={fieldSx}
            {...props}
            SelectProps={{
                IconComponent: KeyboardArrowDownOutlined,
                MenuProps: {
                    slotProps: {
                        paper: { sx: menuPaperSx },
                    },
                },
                ...props.SelectProps,
            }}
        />
    );
}

export function LiveMenuItem({ value, children }: { value: string; children: React.ReactNode }): React.ReactElement {
    return (
        <MenuItem value={value} sx={{ minHeight: space.s48, fontSize: 16, color: tokens.text.primary }}>
            {children}
        </MenuItem>
    );
}

export function cardStyle(padding: number = space.s16): CSSProperties {
    return {
        background: tokens.bg.surface,
        border: `1px solid ${tokens.border.subtle}`,
        borderRadius: radius.card,
        boxShadow: 'none',
        padding,
    };
}

export function textStyle(size: 13 | 15 | 16 | 17 | 20 | 24, weight: 400 | 600 | 700, color: string, marginTop: number): CSSProperties {
    return {
        margin: 0,
        marginTop,
        fontSize: size,
        fontWeight: weight,
        color,
        letterSpacing: 0,
        lineHeight: size >= 20 ? 1.3 : size >= 16 ? 1.5 : 1.4,
        fontFamily: 'inherit',
    };
}

export const numericStyle: CSSProperties = {
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 700,
    letterSpacing: 0,
    fontFamily: 'inherit',
};
