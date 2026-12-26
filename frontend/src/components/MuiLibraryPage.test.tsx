import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { programApi } from '../utils/api';
import MuiLibraryPage from './MuiLibraryPage';

vi.mock('../utils/api', () => ({
    programApi: {
        getMyPrograms: vi.fn(),
        getPrograms: vi.fn(),
    },
}));

function renderLibrary() {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={['/library']}>
                <Routes>
                    <Route path="/library" element={<MuiLibraryPage />} />
                    <Route path="/create" element={<div>등록 폼</div>} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>,
    );
}

describe('library list', () => {
    beforeEach(() => {
        vi.mocked(programApi.getMyPrograms).mockReset();
        vi.mocked(programApi.getPrograms).mockReset();
    });

    it('shows an empty state and opens registration from WOD 등록', async () => {
        vi.mocked(programApi.getMyPrograms).mockResolvedValue({ programs: [] });
        vi.mocked(programApi.getPrograms).mockResolvedValue({ programs: [] });
        renderLibrary();
        expect(await screen.findByRole('heading', { name: '라이브러리' })).toBeInTheDocument();
        expect(screen.getByText(/아직 WOD가 없습니다/)).toBeInTheDocument();
        expect(screen.queryByText('새 크로스핏 WOD 등록')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'WOD 등록' }));
        expect(await screen.findByText('등록 폼')).toBeInTheDocument();
    });

    it('lists my WODs and public WODs, and maps difficulty for display', async () => {
        vi.mocked(programApi.getMyPrograms).mockResolvedValue({
            programs: [{
                id: 1,
                title: '내 엔진',
                description: '내가 만든 운동',
                workout_type: 'wod',
                target_value: '',
                difficulty: 'intermediate',
                is_open: false,
                participants: 0,
                max_participants: 1,
                created_at: '2026-12-11',
            }],
        });
        vi.mocked(programApi.getPrograms).mockResolvedValue({
            programs: [{
                id: 1,
                title: '내 엔진',
                description: '내가 만든 운동',
                creator_name: '리뷰',
                workout_type: 'wod',
                target_value: '',
                difficulty: 'intermediate',
                participants: 0,
                max_participants: 1,
                created_at: '2026-12-11',
                is_registered: false,
                exercises: [],
            }, {
                id: 2,
                title: '공개 프란',
                description: '벤치마크',
                creator_name: '코치',
                workout_type: 'wod',
                target_value: '',
                difficulty: 'advanced',
                participants: 3,
                max_participants: 20,
                created_at: '2026-12-01',
                is_registered: false,
                exercises: [],
            }],
        });
        renderLibrary();
        expect(await screen.findByText('내 엔진')).toBeInTheDocument();
        expect(screen.getByText('공개 프란')).toBeInTheDocument();
        expect(screen.getByText(/중급/)).toBeInTheDocument();
        expect(screen.getByText(/고급/)).toBeInTheDocument();
        expect(screen.queryByText('intermediate')).not.toBeInTheDocument();
        expect(screen.getAllByText('내 엔진')).toHaveLength(1);
        expect(document.body.textContent).not.toContain('·');
        expect(document.body.textContent).not.toContain('→');
        expect(document.body.textContent).not.toContain('↗');
    });
});
