import React, { useEffect, useState } from 'react';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import OpenInFullOutlined from '@mui/icons-material/OpenInFullOutlined';
import { remainingMs } from '../../lib/clockSync';
import type { LiveDivision, LiveSessionView as LiveView, LiveWorkoutType, RankedAthlete } from '../../types/live';
import { connectionLabel, divisionLabel, formatMmSs, myRecord, scoreParts, statusWord, workoutLabel, type LiveNotice } from './copy';
import { haptic } from './haptics';
import { SkippableFade } from './motion';
import { motion, radius, space, tokens } from './tokens';
import {
    LiveButton,
    LiveEmpty,
    LiveErrorCard,
    LiveIconButton,
    LiveMark,
    cardStyle,
    numericStyle,
    textStyle,
} from './ui';

function useClock(view: LiveView, offsetMs: number): { display: string; caption: string; warn: boolean } {
    const { status, started_at_ms: startedAtMs, duration_sec: durationSec } = view.session;
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const read = (at: number) => {
            const left = status === 'live' && startedAtMs !== null
                ? remainingMs({ clientNowMs: at, offsetMs, startedAtMs, durationSec })
                : durationSec * 1000;
            const shown = status === 'lobby' ? durationSec * 1000 : Math.max(0, left);
            return formatMmSs(shown);
        };
        let last = read(Date.now());
        const timer = window.setInterval(() => {
            const at = Date.now();
            const next = read(at);
            if (next === last) return;
            last = next;
            setNow(at);
        }, 200);
        return () => window.clearInterval(timer);
    }, [status, startedAtMs, durationSec, offsetMs]);
    const remaining = status === 'live' && startedAtMs !== null
        ? remainingMs({ clientNowMs: now, offsetMs, startedAtMs, durationSec })
        : durationSec * 1000;
    const ended = status === 'ended' || (status === 'live' && remaining <= 0);
    const displayMs = status === 'lobby' ? durationSec * 1000 : Math.max(0, remaining);
    return {
        display: formatMmSs(displayMs),
        caption: status === 'lobby' ? '시작 전' : ended ? '종료' : '남음',
        warn: status === 'live' && remaining > 0 && remaining <= 10_000,
    };
}

function TimerFace({
    display,
    caption,
    warn,
    size,
    recordSize,
    rounds,
    reps,
}: {
    display: string;
    caption: string;
    warn: boolean;
    size: number;
    recordSize: number;
    rounds: number;
    reps: number;
}): React.ReactElement {
    return (
        <div style={{ textAlign: 'center' }}>
            <p style={textStyle(size >= 112 ? 17 : 15, 400, tokens.text.muted, 0)}>{caption}</p>
            <p
                role="timer"
                aria-label={`${caption} ${display}${warn ? ' 10초 이하' : ''}`}
                style={{
                    ...numericStyle,
                    margin: `${space.s8}px 0 0`,
                    fontSize: size,
                    lineHeight: 1,
                    color: warn ? tokens.warning : tokens.text.primary,
                }}
            >
                {display}
            </p>
            {warn && (
                <p style={textStyle(13, 600, tokens.warning, 8)}>10초 이하</p>
            )}
            <p style={textStyle(13, 400, tokens.text.muted, space.s16)}>내 기록</p>
            <p style={{ ...numericStyle, margin: `${space.s4}px 0 0`, fontSize: recordSize, lineHeight: 1, color: tokens.text.primary }}>
                {myRecord(rounds, reps)}
            </p>
        </div>
    );
}

function Board({
    rows,
    workoutType,
    meId,
}: {
    rows: RankedAthlete[];
    workoutType: LiveWorkoutType;
    meId: number | null;
}): React.ReactElement {
    if (rows.length === 0) {
        return (
            <LiveEmpty
                title="아직 참가자가 없습니다"
                detail="디비전을 고르고 참가하면 순위가 표시됩니다."
                hint="Rx와 Scaled는 따로 집계됩니다."
            />
        );
    }
    return (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {rows.map((row, index) => {
                const mine = row.user_id === meId;
                const score = scoreParts(row, workoutType);
                return (
                    <li
                        key={row.user_id}
                        style={{
                            minHeight: space.s48,
                            display: 'flex',
                            alignItems: 'center',
                            gap: space.s8,
                            padding: `0 ${space.s8}px`,
                            borderTop: index === 0 ? 'none' : `1px solid ${tokens.border.subtle}`,
                            boxShadow: mine ? `inset 2px 0 0 ${tokens.text.primary}` : 'none',
                        }}
                    >
                        <span style={{ ...numericStyle, width: 28, fontSize: 16, color: tokens.text.primary }}>{row.rank}</span>
                        <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: mine ? 700 : 400, color: tokens.text.primary }}>
                            {row.name}
                            {workoutType === 'for_time' && !row.finished ? ' · 미완' : ''}
                        </span>
                        <span style={{ ...numericStyle, fontSize: 16, color: tokens.text.primary }}>{score.main}</span>
                        {score.unit && (
                            <span style={{ fontSize: 13, color: tokens.text.secondary, fontVariantNumeric: 'tabular-nums' }}>{score.unit}</span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

function Actions({
    view,
    hero,
    onTap,
    onStart,
    onFinish,
    onHost,
}: {
    view: LiveView;
    hero: boolean;
    onTap: (kind: 'round' | 'rep') => void;
    onStart: () => void;
    onFinish: () => void;
    onHost: () => void;
}): React.ReactElement {
    const { session, me } = view;
    const live = session.status === 'live';
    const finished = session.workout_type === 'for_time' && me.finished_at_ms !== null;
    const canTap = live && me.is_participant && !finished;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: space.s12 }}>
            {session.status === 'lobby' && me.is_host && (
                <LiveButton point onClick={onStart}>세션 시작</LiveButton>
            )}
            {session.status === 'lobby' && !me.is_host && (
                <p style={textStyle(15, 400, tokens.text.secondary, 0)}>호스트가 시작하면 카운트가 시작됩니다.</p>
            )}
            {live && (
                <>
                    <LiveButton point hero={hero} disabled={!canTap} onClick={() => onTap('round')} ariaLabel="라운드 1 추가">
                        <span style={{ ...numericStyle, fontSize: 32, color: 'inherit' }}>+1</span>
                        <span style={{ marginLeft: space.s8, fontSize: 17, fontWeight: 700 }}>라운드</span>
                    </LiveButton>
                    <LiveButton disabled={!canTap} onClick={() => onTap('rep')} ariaLabel="렙 1 추가">+1 렙</LiveButton>
                    {session.workout_type === 'for_time' && (
                        <LiveButton disabled={!canTap} onClick={onFinish} ariaLabel="운동 완료">완료</LiveButton>
                    )}
                    {!me.is_participant && (
                        <p style={textStyle(13, 400, tokens.text.muted, 0)}>참가 후 기록을 남길 수 있습니다.</p>
                    )}
                    {finished && (
                        <p style={textStyle(13, 400, tokens.text.muted, 0)}>이미 완료했습니다.</p>
                    )}
                </>
            )}
            {session.status === 'ended' && (
                <p style={textStyle(15, 400, tokens.text.secondary, 0)}>세션이 종료되었습니다. 기록을 더 받을 수 없습니다.</p>
            )}
            {me.is_host && live && (
                <LiveButton onClick={onHost}>호스트 컨트롤</LiveButton>
            )}
        </div>
    );
}

export const LiveSessionView: React.FC<{
    view: LiveView;
    connected: boolean;
    offsetMs: number;
    error: LiveNotice | null;
    onRetry: () => void;
    onBack: () => void;
    onTap: (kind: 'round' | 'rep') => void;
    onStart: () => Promise<boolean>;
    onEnd: () => Promise<boolean>;
    onFinish: () => Promise<boolean>;
}> = ({ view, connected, offsetMs, error, onRetry, onBack, onTap, onStart, onEnd, onFinish }) => {
    const clock = useClock(view, offsetMs);
    const [full, setFull] = useState(false);
    const [host, setHost] = useState(false);
    const [tab, setTab] = useState<LiveDivision>(view.me.division ?? 'rx');
    const { session, me } = view;
    const meId = me.is_participant ? me.user_id : null;
    const rows = tab === 'rx' ? view.leaderboard.rx : view.leaderboard.scaled;
    const meta = [
        workoutLabel(session.workout_type),
        `세션 ${session.id}`,
        session.reps_per_round ? `라운드당 ${session.reps_per_round}렙` : null,
        me.division ? divisionLabel(me.division) : me.is_participant ? null : '호스트',
    ].filter(Boolean).join(' · ');

    const endSession = () => {
        void onEnd().then((ok) => {
            if (!ok) return;
            haptic('medium');
            setHost(false);
        });
    };

    const startSession = () => {
        void onStart().then((ok) => {
            if (ok) haptic('medium');
        });
    };

    return (
        <div aria-hidden={full || undefined}>
            {error && (
                <div style={{ marginBottom: space.s16 }}>
                    <LiveErrorCard title={error.title} reason={error.reason} onRetry={onRetry} />
                </div>
            )}
            <header style={{ display: 'flex', alignItems: 'center', gap: space.s8, minHeight: space.s48 }}>
                <LiveIconButton label="뒤로" onClick={onBack}>
                    <ArrowBackOutlined aria-hidden="true" style={{ fontSize: 24 }} />
                </LiveIconButton>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <h1 style={{ ...textStyle(17, 700, tokens.text.primary, 0), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {session.title}
                    </h1>
                    <p style={textStyle(13, 400, tokens.text.muted, 0)}>{connectionLabel(connected)}</p>
                </div>
                <LiveIconButton label="전체 화면" onClick={() => setFull(true)}>
                    <OpenInFullOutlined aria-hidden="true" style={{ fontSize: 24 }} />
                </LiveIconButton>
                {session.status === 'live' ? <LiveMark /> : (
                    <span style={{ fontSize: 13, fontWeight: 700, color: tokens.text.secondary, flex: '0 0 auto' }}>
                        {session.status === 'lobby' ? '예정' : '종료'}
                    </span>
                )}
            </header>
            <p style={textStyle(15, 400, tokens.text.secondary, space.s12)}>{meta}</p>
            <section style={{ ...cardStyle(space.s24), marginTop: space.s16 }} aria-label="타이머">
                <TimerFace
                    display={clock.display}
                    caption={clock.caption}
                    warn={clock.warn}
                    size={72}
                    recordSize={32}
                    rounds={me.cumulative_rounds}
                    reps={me.cumulative_reps}
                />
            </section>
            <div style={{ marginTop: space.s16 }}>
                <Actions
                    view={view}
                    hero
                    onTap={onTap}
                    onStart={startSession}
                    onFinish={() => { void onFinish(); }}
                    onHost={() => setHost(true)}
                />
            </div>
            <section style={{ ...cardStyle(), marginTop: space.s16 }} aria-label="리더보드">
                <div role="tablist" aria-label="디비전" style={{ display: 'flex', borderBottom: `1px solid ${tokens.border.subtle}` }}>
                    {(['rx', 'scaled'] as const).map((item) => {
                        const selected = tab === item;
                        return (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                className="live-press live-state"
                                onClick={() => {
                                    if (!selected) haptic('selection');
                                    setTab(item);
                                }}
                                style={{
                                    flex: 1,
                                    minHeight: space.s48,
                                    border: 'none',
                                    background: 'transparent',
                                    color: tokens.text.primary,
                                    fontWeight: selected ? 700 : 600,
                                    fontSize: 16,
                                    letterSpacing: 0,
                                    fontFamily: 'inherit',
                                    boxShadow: selected ? `inset 0 -2px 0 ${tokens.text.primary}` : 'none',
                                    cursor: 'pointer',
                                }}
                            >
                                {divisionLabel(item)}
                            </button>
                        );
                    })}
                </div>
                <div role="tabpanel" style={{ marginTop: space.s12 }}>
                    <Board rows={rows} workoutType={session.workout_type} meId={meId} />
                </div>
                <p style={textStyle(13, 400, tokens.text.muted, space.s12)}>약 1초마다 갱신 · Rx와 Scaled는 따로 집계</p>
            </section>

            <SkippableFade
                open={full}
                enterMs={motion.fullscreenEnterMs}
                exitMs={motion.fullscreenExitMs}
                zIndex={1300}
                onClose={() => setFull(false)}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="전체 화면 타이머"
                    aria-hidden={host || undefined}
                    style={{
                        position: 'absolute',
                        inset: 0,
                        background: tokens.bg.canvas,
                        color: tokens.text.primary,
                        display: 'flex',
                        flexDirection: 'column',
                        padding: space.s16,
                    }}
                >
                    <header style={{ display: 'flex', alignItems: 'center', gap: space.s8, minHeight: space.s48 }}>
                        <LiveIconButton label="전체 화면 닫기" onClick={() => setFull(false)}>
                            <CloseOutlined aria-hidden="true" style={{ fontSize: 24 }} />
                        </LiveIconButton>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ ...textStyle(17, 700, tokens.text.primary, 0), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.title}</p>
                            <p style={textStyle(13, 400, tokens.text.muted, 0)}>{connectionLabel(connected)}</p>
                        </div>
                        {session.status === 'live' && <LiveMark />}
                    </header>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <TimerFace
                            display={clock.display}
                            caption={clock.caption}
                            warn={clock.warn}
                            size={112}
                            recordSize={48}
                            rounds={me.cumulative_rounds}
                            reps={me.cumulative_reps}
                        />
                    </div>
                    <Actions
                        view={view}
                        hero
                        onTap={onTap}
                        onStart={startSession}
                        onFinish={() => { void onFinish(); }}
                        onHost={() => setHost(true)}
                    />
                </div>
            </SkippableFade>

            <SkippableFade
                open={host}
                enterMs={motion.sheetEnterMs}
                exitMs={motion.sheetExitMs}
                zIndex={1400}
                onClose={() => setHost(false)}
            >
                <div
                    role="presentation"
                    onClick={() => setHost(false)}
                    style={{ position: 'absolute', inset: 0, background: tokens.scrim }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="live-host-title"
                        onClick={(event) => event.stopPropagation()}
                        style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: tokens.bg.elevated,
                            border: `1px solid ${tokens.border.subtleElevated}`,
                            borderBottom: 'none',
                            borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
                            padding: space.s16,
                            boxShadow: 'none',
                        }}
                    >
                        <h2 id="live-host-title" style={textStyle(20, 700, tokens.text.primary, 0)}>호스트 컨트롤</h2>
                        <p style={textStyle(15, 400, tokens.text.secondary, 8)}>
                            세션 {session.id} · {statusWord(session.status)} · 남은 시간 {clock.display}
                        </p>
                        <p style={textStyle(13, 400, tokens.text.muted, 8)}>종료하면 더 이상 기록을 받을 수 없습니다.</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: space.s12, marginTop: space.s16 }}>
                            {session.status === 'live' && (
                                <LiveButton danger onClick={endSession}>세션 종료</LiveButton>
                            )}
                            <LiveButton onClick={() => setHost(false)}>닫기</LiveButton>
                        </div>
                    </div>
                </div>
            </SkippableFade>
        </div>
    );
};
