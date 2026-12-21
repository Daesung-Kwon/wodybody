import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useWindowClass } from '../../hooks/useWindowClass';
import { horizontalPadding } from '../../lib/windowClass';

interface LegalLayoutProps {
    title: string;
    notice: string;
    sections: Array<{ heading: string; body: string[] }>;
}

export default function LegalLayout({ title, notice, sections }: LegalLayoutProps) {
    const windowClass = useWindowClass();
    const pad = horizontalPadding(windowClass);

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'var(--wb-canvas)', color: 'var(--wb-text)' }}>
            <Box
                sx={{
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    px: `${pad}px`,
                    borderBottom: '1px solid var(--wb-border-subtle)',
                    gap: 2,
                }}
            >
                <Typography
                    component={RouterLink}
                    to="/"
                    sx={{ color: 'var(--wb-text)', textDecoration: 'none', fontWeight: 700 }}
                >
                    WodyBody
                </Typography>
            </Box>
            <Box sx={{ maxWidth: 720, mx: 'auto', px: `${pad}px`, py: 3 }}>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 2 }}>
                    {title}
                </Typography>
                <Box
                    sx={{
                        bgcolor: 'var(--wb-surface)',
                        borderRadius: '16px',
                        p: 2,
                        mb: 3,
                    }}
                >
                    <Typography sx={{ color: 'var(--wb-text)' }}>{notice}</Typography>
                </Box>
                {sections.map((section) => (
                    <Box key={section.heading} sx={{ mb: 3 }}>
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                            {section.heading}
                        </Typography>
                        {section.body.map((line) => (
                            <Typography
                                key={line}
                                sx={{ color: 'var(--wb-text-secondary)', mb: 1, lineHeight: 1.6 }}
                            >
                                {line}
                            </Typography>
                        ))}
                    </Box>
                ))}
            </Box>
        </Box>
    );
}
