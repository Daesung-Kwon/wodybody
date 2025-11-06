import React from 'react';
import { Box } from '@mui/material';
import { useTheme } from '../theme/ThemeProvider';

interface WodyBodyLogoProps {
    variant?: 'simple' | 'detailed' | 'icon-only';
    size?: 'small' | 'medium' | 'large';
    color?: 'primary' | 'secondary' | 'inherit';
}

const WodyBodyLogo: React.FC<WodyBodyLogoProps> = ({
    variant = 'simple',
    size = 'medium',
}) => {
    const { isDarkMode } = useTheme();

    const getSizeStyles = () => {
        switch (size) {
            case 'small':
                return { height: 60 }; // 40 -> 60
            case 'large':
                return { height: 200 }; // 80 -> 200 (로그인 페이지용)
            default:
                return { height: 100 };
        }
    };

    // 로고 이미지 경로
    const logoSrc = isDarkMode
        ? '/logo-dark.png'  // 다크 모드: 검은 배경에 흰 텍스트
        : '/logo-light.png'; // 라이트 모드: 흰 배경에 검은 텍스트

    const sizeStyles = getSizeStyles();

    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                maxWidth: size === 'large' ? 400 : size === 'small' ? 200 : 300,
            }}
        >
            <img
                src={logoSrc}
                alt="WODYBODY"
                style={{
                    height: sizeStyles.height,
                    width: '100%',
                    objectFit: 'contain',
                    imageRendering: 'crisp-edges', // 선명하게 렌더링
                }}
            />
        </Box>
    );
};

export default WodyBodyLogo;
