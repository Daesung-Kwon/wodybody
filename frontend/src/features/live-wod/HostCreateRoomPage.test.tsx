import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { LocaleProvider } from '../../contexts/LocaleContext';
import { AuthProvider } from '../../contexts/AuthContext';
import { setAccessToken } from '../../lib/tokenStore';
import HostCreateRoomPage from './HostCreateRoomPage';
import { HOST_COPY, containsForbiddenDecorators, hostCopyValues } from './hostCopy';
import { readStoredHostKey } from './hostAuth';

vi.mock('../../utils/api', () => ({
    userApi: {
        getProfile: vi.fn(),
        logout: vi.fn(),
    },
    setGlobalRedirectToLogin: vi.fn(),
}));

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function renderCreate() {
    return render(
        <ThemeProvider>
            <LocaleProvider>
                <AuthProvider onRedirectToLogin={() => undefined}>
                    <MemoryRouter initialEntries={['/host/new']}>
                        <Routes>
                            <Route path="/host/new" element={<HostCreateRoomPage />} />
                            <Route path="/host/rooms/:code" element={<div>host-room</div>} />
                        </Routes>
                    </MemoryRouter>
                </AuthProvider>
            </LocaleProvider>
        </ThemeProvider>,
    );
}

describe('HostCreateRoomPage', () => {
    const fetchMock = vi.fn();
    const writeText = vi.fn();

    beforeEach(async () => {
        localStorage.clear();
        localStorage.setItem('wb-lang', 'ko');
        await setAccessToken(null);
        fetchMock.mockReset();
        writeText.mockReset();
        writeText.mockResolvedValue(undefined);
        vi.stubGlobal('fetch', fetchMock);
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('renders the 3-field create form and posts today_auto by default', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                {
                    room_code: 'k7m2pq9x',
                    invite_url: 'https://www.wodybody.com/r/k7m2pq9x',
                    host_url: 'https://www.wodybody.com/host/rooms/k7m2pq9x#host_key=tok-1',
                    host_token: 'tok-1',
                    plan_tier: 'free',
                    max_members: 10,
                    server_now_ms: Date.now(),
                },
                201,
            ),
        );
        const { container } = renderCreate();
        expect(screen.getByText(HOST_COPY.createTitle)).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.headlineLine1)).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.headlineLine2)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(HOST_COPY.roomName), { target: { value: '아침 6시 홈트방' } });
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.createCta }));
        expect(await screen.findByText(HOST_COPY.createdTitle)).toBeInTheDocument();
        const createCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/api/rooms'));
        expect(createCall).toBeTruthy();
        expect(JSON.parse(String((createCall?.[1] as RequestInit).body))).toMatchObject({
            title: '아침 6시 홈트방',
            default_wod_mode: 'today_auto',
            default_pool_day: null,
        });
        expect(readStoredHostKey('k7m2pq9x')).toBe('tok-1');
        expect(screen.getByText(/\/r\/k7m2pq9x/)).toBeInTheDocument();
        expect(screen.getByText(/#host_key=tok-1/)).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.saveHostLink)).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.hostSavedOnDevice)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: HOST_COPY.openHost })).toBeInTheDocument();
        expect(containsForbiddenDecorators(container.textContent ?? '')).toBe(false);
        for (const value of hostCopyValues()) {
            expect(containsForbiddenDecorators(value)).toBe(false);
        }
    });

    it('shows both links once and copies them independently', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                {
                    room_code: 'k7m2pq9x',
                    invite_url: 'https://www.wodybody.com/r/k7m2pq9x',
                    host_url: 'https://www.wodybody.com/host/rooms/k7m2pq9x#host_key=tok-1',
                    host_token: 'tok-1',
                    plan_tier: 'free',
                    max_members: 10,
                    server_now_ms: Date.now(),
                },
                201,
            ),
        );
        renderCreate();
        fireEvent.change(screen.getByLabelText(HOST_COPY.roomName), { target: { value: '아침 6시 홈트방' } });
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.createCta }));
        expect(await screen.findByRole('button', { name: `${HOST_COPY.inviteLink} ${HOST_COPY.copy}` })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: `${HOST_COPY.inviteLink} ${HOST_COPY.copy}` }));
        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/r/k7m2pq9x'));
        });
        fireEvent.click(screen.getByRole('button', { name: `${HOST_COPY.hostLink} ${HOST_COPY.copy}` }));
        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#host_key=tok-1'));
        });
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.openHost }));
        expect(await screen.findByText('host-room')).toBeInTheDocument();
    });

    it('requires a room name before creating', async () => {
        renderCreate();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.createCta }));
        expect(await screen.findByText(HOST_COPY.titleRequired)).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('labels pool days as Day N and warns before leaving without copying the host link', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                {
                    room_code: 'k7m2pq9x',
                    invite_url: 'https://www.wodybody.com/r/k7m2pq9x',
                    host_url: 'https://www.wodybody.com/host/rooms/k7m2pq9x#host_key=tok-1',
                    host_token: 'tok-1',
                    plan_tier: 'free',
                    max_members: 10,
                    server_now_ms: Date.now(),
                },
                201,
            ),
        );
        renderCreate();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.todayWorkout }));
        expect(screen.getByText(HOST_COPY.poolDayHelper)).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Day 1' })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Day 30' })).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(HOST_COPY.roomName), { target: { value: '아침 6시 홈트방' } });
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.createCta }));
        expect(await screen.findByText(HOST_COPY.createdTitle)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: HOST_COPY.back }));
        expect(await screen.findByText(HOST_COPY.copyHostBeforeLeave)).toBeInTheDocument();
        expect(screen.getByText(HOST_COPY.createdTitle)).toBeInTheDocument();
    });
});
