import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';
import { LocaleProvider } from './contexts/LocaleContext';
import './index.css';
import '@burnfat/motion.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
        <ThemeProvider>
            <LocaleProvider>
                <App />
            </LocaleProvider>
        </ThemeProvider>
    </React.StrictMode>
);
