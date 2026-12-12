import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { useNavigate, useParams } from 'react-router-dom';
import { estimateOffset, type TimeSample } from '../lib/clockSync';
import { createLiveSocket } from '../lib/liveSocket';
import { getAccessToken } from '../lib/tokenStore';
import type { LiveDivision, LiveLeaderboardEvent, LiveRoomEvent, LiveSessionView } from '../types/live';
import { liveApi } from '../utils/api';
import { isJoinRequired, isMissingSession, mapLiveError, type LiveNotice } from './live/copy';
import { haptic } from './live/haptics';
import { LiveFeed, type CreatePayload, type FeedCard } from './live/LiveFeed';
import './live/liveMotion.css';
import { LiveSessionView as SessionScreen } from './live/LiveSessionView';
import { leaveRoute, useReducedMotion, useRouteEnterSkip } from './live/motion';
import { forgetSession, readRecent, rememberSession } from './live/recentSessions';
import { liveFont, space, tokens } from './live/tokens';
import { DivisionPicker, LiveButton, LiveErrorCard, LiveLoading, textStyle } from './live/ui';

function toCard(view: LiveSessionView): FeedCard {
    return {
        id: view.session.id,
        title: view.session.title,
        workout_type: view.session.workout_type,
        duration_sec: view.session.duration_sec,
        status: view.session.status,
        reps_per_round: view.session.reps_per_round,
        participants: view.leaderboard.rx.length + view.leaderboard.scaled.length,
    };
}

const LiveSessionPage: React.FC = () => {
    const params = useParams();
    const navigate = useNavigate();
    const reduced = useReducedMotion();
    useRouteEnterSkip(reduced);
    const sessionId = params.sessionId ? Number(params.sessionId) : null;
    const validId = sessionId !== null && Number.isFinite(sessionId);

    const [view, setView] = useState<LiveSessionView | null>(null);
    const [error, setError] = useState<LiveNotice | null>(null);
    const [needsJoin, setNeedsJoin] = useState(false);
    const [connected, setConnected] = useState(false);
    const [offsetMs, setOffsetMs] = useState(0);
    const [division, setDivision] = useState<LiveDivision>('rx');
    const [busy, setBusy] = useState(false);
    const [cards, setCards] = useState<FeedCard[]>([]);
    const [reloadKey, setReloadKey] = useState(0);
    const tapChain = useRef<Promise<void>>(Promise.resolve());
    const lastAction = useRef<(() => Promise<LiveSessionView>) | null>(null);

    const go = useCallback((path: string) => {
        leaveRoute(reduced, () => navigate(path));
    }, [navigate, reduced]);

    const applyRoom = useCallback((payload: LiveRoomEvent) => {
        setView((prev) => {
            if (!prev || prev.session.id !== payload.session.id) return prev;
            return { ...prev, session: payload.session, leaderboard: payload.leaderboard };
        });
    }, []);

    const applyBoard = useCallback((payload: LiveLeaderboardEvent) => {
        setView((prev) => {
            if (!prev || prev.session.id !== payload.session_id) return prev;
            return {
                ...prev,
                session: { ...prev.session, server_time_ms: payload.server_time_ms },
                leaderboard: payload.leaderboard,
            };
        });
    }, []);

    useEffect(() => {
        if (!validId || sessionId === null) {
            setView(null);
            setNeedsJoin(false);
            return undefined;
        }
        let cancelled = false;
        setError(null);
        liveApi.get(sessionId)
            .then((next) => {
                if (cancelled) return;
                setView(next);
                setNeedsJoin(false);
                rememberSession(next.session);
            })
            .catch((err: unknown) => {
                if (cancelled) return;
                setView(null);
                if (isJoinRequired(err)) {
                    setNeedsJoin(true);
                    setError(null);
                } else {
                    setNeedsJoin(false);
                    setError(mapLiveError(err));
                }
            });
        return () => {
            cancelled = true;
        };
    }, [sessionId, validId, reloadKey]);

    useEffect(() => {
        if (validId) return undefined;
        let cancelled = false;
        const cached = readRecent();
        setCards(cached.map((row) => ({ ...row, participants: null })));
        void (async () => {
            const loaded = await Promise.all(cached.map(async (row) => {
                try {
                    const next = await liveApi.get(row.id);
                    rememberSession(next.session);
                    return toCard(next);
                } catch (err: unknown) {
                    if (isMissingSession(err)) {
                        forgetSession(row.id);
                        return null;
                    }
                    return { ...row, participants: null };
                }
            }));
            if (!cancelled) {
                setCards(loaded.filter((row): row is FeedCard => row !== null));
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [validId, reloadKey]);

    useEffect(() => {
        if (!validId) return undefined;
        let cancelled = false;
        const samples: TimeSample[] = [];
        const run = async () => {
            try {
                for (let i = 0; i < 5; i += 1) {
                    const clientSendMs = Date.now();
                    const body = await liveApi.time();
                    const clientRecvMs = Date.now();
                    samples.push({ clientSendMs, clientRecvMs, serverTimeMs: body.server_time_ms });
                }
                if (cancelled) return;
                setOffsetMs(estimateOffset(samples).offsetMs);
            } catch {
                if (!cancelled) setOffsetMs(0);
            }
        };
        void run();
        return () => {
            cancelled = true;
        };
    }, [validId, sessionId]);

    useEffect(() => {
        if (!validId || sessionId === null) return undefined;
        let cancelled = false;
        let socket: Socket | null = null;
        const connect = async () => {
            const token = await getAccessToken();
            if (!token || cancelled) return;
            const next = createLiveSocket(token);
            if (cancelled) {
                next.disconnect();
                return;
            }
            socket = next;
            next.on('connect', () => {
                setConnected(true);
                next.emit('live_join', { session_id: sessionId });
            });
            next.on('disconnect', () => setConnected(false));
            next.on('live_state', (payload: LiveSessionView) => {
                setView(payload);
                setNeedsJoin(false);
                rememberSession(payload.session);
            });
            next.on('live_session', (payload: LiveRoomEvent) => applyRoom(payload));
            next.on('live_leaderboard', (payload: LiveLeaderboardEvent) => applyBoard(payload));
            next.on('live_error', (payload: { message?: string }) => {
                if (payload?.message) {
                    setError(mapLiveError(payload.message));
                    haptic('error');
                }
            });
        };
        void connect();
        return () => {
            cancelled = true;
            socket?.emit('live_leave', { session_id: sessionId });
            socket?.disconnect();
            setConnected(false);
        };
    }, [applyBoard, applyRoom, sessionId, validId]);

    const runAction = async (action: () => Promise<LiveSessionView>): Promise<boolean> => {
        lastAction.current = action;
        setError(null);
        try {
            const next = await action();
            setView(next);
            rememberSession(next.session);
            return true;
        } catch (err: unknown) {
            setError(mapLiveError(err));
            haptic('error');
            return false;
        }
    };

    const onCreate = async (payload: CreatePayload) => {
        setBusy(true);
        setError(null);
        try {
            const created = await liveApi.create({
                title: payload.title,
                workout_type: payload.workoutType,
                duration_sec: payload.durationSec,
                reps_per_round: payload.repsPerRound,
                division: payload.division,
            });
            rememberSession(created.session);
            go(`/live/${created.session.id}`);
        } catch (err: unknown) {
            setError(mapLiveError(err));
            haptic('error');
        } finally {
            setBusy(false);
        }
    };

    const onJoin = async (id: number, nextDivision: LiveDivision) => {
        setBusy(true);
        setError(null);
        try {
            const joined = await liveApi.join(id, nextDivision);
            setView(joined);
            setNeedsJoin(false);
            rememberSession(joined.session);
            if (!validId || sessionId !== id) go(`/live/${id}`);
        } catch (err: unknown) {
            setError(mapLiveError(err));
            haptic('error');
        } finally {
            setBusy(false);
        }
    };

    const onTap = (kind: 'round' | 'rep') => {
        if (!view) return;
        const id = view.session.id;
        tapChain.current = tapChain.current.then(async () => {
            const ok = await runAction(() => liveApi.tap(id, { kind, client_ts_ms: Date.now() }));
            if (ok) haptic('medium');
        });
    };

    const retry = () => {
        if (lastAction.current) {
            void runAction(lastAction.current);
            return;
        }
        if (validId) setReloadKey((value) => value + 1);
        else setReloadKey((value) => value + 1);
    };

    const loading = validId && !view && !needsJoin && !error;

    return (
        <div
            className="live-wod-root"
            style={{
                background: tokens.bg.canvas,
                color: tokens.text.primary,
                fontFamily: liveFont,
                minHeight: 'calc(100dvh - 128px)',
                padding: space.s16,
                letterSpacing: 0,
            }}
        >
            {!validId && (
                <LiveFeed
                    cards={cards}
                    busy={busy}
                    notice={error}
                    onRetry={retry}
                    onCreate={(payload) => { void onCreate(payload); }}
                    onJoin={(id, nextDivision) => { void onJoin(id, nextDivision); }}
                    onOpen={(id) => go(`/live/${id}`)}
                    onInvalid={(title, reason) => {
                        setError({ title, reason });
                        haptic('error');
                    }}
                />
            )}
            {loading && <LiveLoading onRetry={retry} />}
            {validId && !view && error && (
                <LiveErrorCard title={error.title} reason={error.reason} onRetry={retry} />
            )}
            {validId && needsJoin && sessionId !== null && (
                <section style={{ maxWidth: 420, margin: '0 auto' }}>
                    <h1 style={textStyle(20, 700, tokens.text.primary, 0)}>세션 {sessionId} 참가</h1>
                    <p style={textStyle(15, 400, tokens.text.secondary, 8)}>
                        Rx와 Scaled는 따로 집계됩니다. 시작한 뒤에는 디비전을 바꿀 수 없습니다.
                    </p>
                    <div style={{ marginTop: space.s16 }}>
                        <DivisionPicker value={division} onChange={setDivision} />
                    </div>
                    <div style={{ marginTop: space.s16 }}>
                        <LiveButton point disabled={busy} onClick={() => { void onJoin(sessionId, division); }}>
                            이 디비전으로 참가
                        </LiveButton>
                    </div>
                </section>
            )}
            {view && (
                <SessionScreen
                    view={view}
                    connected={connected}
                    offsetMs={offsetMs}
                    error={validId ? error : null}
                    onRetry={retry}
                    onBack={() => go('/live')}
                    onTap={onTap}
                    onStart={() => runAction(() => liveApi.start(view.session.id))}
                    onEnd={() => runAction(() => liveApi.end(view.session.id))}
                    onFinish={() => runAction(() => liveApi.finish(view.session.id))}
                />
            )}
        </div>
    );
};

export default LiveSessionPage;
