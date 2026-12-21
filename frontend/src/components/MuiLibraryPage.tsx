import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    CircularProgress,
    Stack,
    Typography,
} from './common/MuiComponents';
import { programApi } from '../utils/api';
import { difficultyLabel } from '../lib/workoutLabels';
import { MyProgram, Program } from '../types';

const MuiLibraryPage: React.FC = () => {
    const navigate = useNavigate();
    const [mine, setMine] = useState<MyProgram[] | null>(null);
    const [openPrograms, setOpenPrograms] = useState<Program[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);
        try {
            const [mineRes, publicRes] = await Promise.all([
                programApi.getMyPrograms(),
                programApi.getPrograms(),
            ]);
            const mineList = mineRes.programs ?? [];
            const mineIds = new Set(mineList.map((program) => program.id));
            setMine(mineList);
            setOpenPrograms((publicRes.programs ?? []).filter((program) => !mineIds.has(program.id)));
        } catch (e: unknown) {
            setMine([]);
            setOpenPrograms([]);
            setError(e instanceof Error ? e.message : '목록을 불러오지 못했습니다');
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const goCreate = () => navigate('/create');

    if (mine === null || openPrograms === null) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
                <CircularProgress />
            </Box>
        );
    }

    const empty = !error && mine.length === 0 && openPrograms.length === 0;

    return (
        <Box sx={{ maxWidth: 1120, mx: 'auto', px: { xs: 2, md: 5 }, py: { xs: 3, md: 6 } }}>
            <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={2}
                sx={{ mb: 3 }}
            >
                <Typography
                    variant="h1"
                    component="h1"
                    sx={{ fontSize: 'clamp(2rem, 6vw, 3.25rem)', letterSpacing: '-0.04em', lineHeight: 1.05 }}
                >
                    라이브러리
                </Typography>
                {!empty && (
                    <Button variant="contained" onClick={goCreate} sx={{ minHeight: 44, flexShrink: 0 }}>
                        WOD 등록
                    </Button>
                )}
            </Stack>

            {error && (
                <Alert
                    severity="error"
                    action={<Button color="inherit" onClick={() => { void load(); }}>다시 시도</Button>}
                >
                    {error}
                </Alert>
            )}

            {empty && (
                <Card>
                    <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                        <Typography variant="body1" sx={{ maxWidth: 520, lineHeight: 1.6 }}>
                            아직 WOD가 없습니다. 등록하면 오늘의 운동 후보가 됩니다.
                        </Typography>
                        <Button
                            variant="contained"
                            onClick={goCreate}
                            sx={{ mt: 3, minHeight: 56, fontWeight: 700 }}
                        >
                            WOD 등록
                        </Button>
                    </CardContent>
                </Card>
            )}

            {!empty && !error && (
                <Stack spacing={4}>
                    <LibrarySection
                        title="내 WOD"
                        emptyText="만든 WOD가 없습니다."
                        items={mine.map((program) => ({
                            id: program.id,
                            title: program.title,
                            description: program.description,
                            difficulty: program.difficulty,
                        }))}
                    />
                    <LibrarySection
                        title="공개 WOD"
                        emptyText="공개된 WOD가 없습니다."
                        items={openPrograms.map((program) => ({
                            id: program.id,
                            title: program.title,
                            description: program.description,
                            difficulty: program.difficulty,
                            meta: program.creator_name,
                        }))}
                    />
                </Stack>
            )}
        </Box>
    );
};

interface LibraryItem {
    id: number;
    title: string;
    description?: string;
    difficulty?: string;
    meta?: string;
}

const LibrarySection: React.FC<{ title: string; emptyText: string; items: LibraryItem[] }> = ({
    title,
    emptyText,
    items,
}) => (
    <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 1.5, letterSpacing: '-0.02em' }}>
            {title}
        </Typography>
        {items.length === 0 ? (
            <Typography variant="body2" color="text.secondary">{emptyText}</Typography>
        ) : (
            <Stack spacing={1.5}>
                {items.map((item) => {
                    const difficulty = difficultyLabel(item.difficulty);
                    const bits = [difficulty, item.meta].filter(Boolean);
                    return (
                        <Card key={item.id}>
                            <CardContent sx={{ py: 2, px: 2.5, '&:last-child': { pb: 2 } }}>
                                <Typography sx={{ fontWeight: 650, letterSpacing: '-0.02em' }}>
                                    {item.title}
                                </Typography>
                                {bits.length > 0 && (
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                        {bits.join('  ·  ')}
                                    </Typography>
                                )}
                                {item.description && (
                                    <Typography variant="body2" sx={{ mt: 1, lineHeight: 1.5 }}>
                                        {item.description}
                                    </Typography>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </Stack>
        )}
    </Box>
);

export default MuiLibraryPage;
