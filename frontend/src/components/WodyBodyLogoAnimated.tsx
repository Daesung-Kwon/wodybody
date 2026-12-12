import React from 'react';
import { Box, keyframes } from '@mui/material';
import { useTheme } from '../theme/ThemeProvider';
import logoDark from '../assets/logo-dark.png';
import logoLight from '../assets/logo-light.png';

interface WodyBodyLogoAnimatedProps {
    size?: 'small' | 'medium' | 'large';
    animate?: boolean;
}

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const WodyBodyLogoAnimated: React.FC<WodyBodyLogoAnimatedProps> = ({
    size = 'medium',
    animate = true,
}) => {
    const { isDarkMode } = useTheme();
    
    const getSizeStyles = () => {
        switch (size) {
            case 'small':
                return { height: 60 };
            case 'large':
                return { height: 200 };
            default:
                return { height: 100 };
        }
    };

    // Vite 번들 import (WodyBodyLogo 와 동일, 해시 파일명으로 캐싱)
    const logoSrc = isDarkMode ? logoDark : logoLight;
    const sizeStyles = getSizeStyles();

    return (
        <Box 
            sx={{ 
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                maxWidth: size === 'large' ? 400 : size === 'small' ? 200 : 300,
                animation: animate ? `${fadeIn} 200ms ease-out` : 'none',
                '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
        >
            <img
                src={logoSrc}
                alt="WODYBODY"
                style={{
                    height: sizeStyles.height,
                    width: '100%',
                    objectFit: 'contain',
                }}
            />
        </Box>
    );
};

export default WodyBodyLogoAnimated;

