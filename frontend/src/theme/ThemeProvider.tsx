import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { ThemeProvider as MuiThemeProvider, CssBaseline } from '@mui/material';
import { crossfitTheme, crossfitDarkTheme } from './theme';

// 테마 컨텍스트 타입 정의
interface ThemeContextType {
    isDarkMode: boolean;
    toggleTheme: () => void;
}

// 테마 컨텍스트 생성
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// 테마 프로바이더 컴포넌트
interface ThemeProviderProps {
    children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
    // 로컬 스토리지에서 테마 설정 불러오기
    // 저장값이 light 일 때만 라이트. 미설정·dark 는 다크 기본.
    const [isDarkMode, setIsDarkMode] = useState(() => {
        const savedTheme = localStorage.getItem('crossfit-theme');
        return savedTheme !== 'light';
    });

    useEffect(() => {
        const background = isDarkMode ? '#000000' : '#FFFFFF';
        document.documentElement.style.backgroundColor = background;
        document.body.style.backgroundColor = background;
        document.documentElement.style.colorScheme = isDarkMode ? 'dark' : 'light';
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', background);
    }, [isDarkMode]);

    const toggleTheme = () => {
        const newTheme = !isDarkMode;
        setIsDarkMode(newTheme);
        localStorage.setItem('crossfit-theme', newTheme ? 'dark' : 'light');
        window.dispatchEvent(new Event('wodybody-theme'));
    };

    // 현재 테마 선택
    const currentTheme = isDarkMode ? crossfitDarkTheme : crossfitTheme;

    return (
        <ThemeContext.Provider value={{ isDarkMode, toggleTheme }}>
            <MuiThemeProvider theme={currentTheme}>
                <CssBaseline />
                {children}
            </MuiThemeProvider>
        </ThemeContext.Provider>
    );
};

// 테마 컨텍스트 훅
export const useTheme = (): ThemeContextType => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
