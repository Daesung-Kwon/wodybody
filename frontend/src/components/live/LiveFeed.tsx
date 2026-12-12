import React, { useState } from 'react';
import type { LiveDivision, LiveStatus, LiveWorkoutType } from '../../types/live';
import { durationLabel, workoutLabel, type LiveNotice } from './copy';
import { haptic } from './haptics';
import { SkippableFade } from './motion';
import { motion, radius, space, tokens } from './tokens';
import {
    DivisionPicker,
    LiveButton,
    LiveEmpty,
    LiveErrorCard,
    LiveField,
    LiveMark,
    LiveMenuItem,
    cardStyle,
    textStyle,
} from './ui';

export interface FeedCard {
    id: number;
    title: string;
    workout_type: LiveWorkoutType;
    duration_sec: number;
    status: LiveStatus;
    reps_per_round: number | null;
    participants: number | null;
}

export interface CreatePayload {
    title: string;
    workoutType: LiveWorkoutType;
    durationSec: number;
    repsPerRound: number | null;
    division: LiveDivision;
}

type FeedFilter = 'all' | 'live' | 'lobby';

const filters: Array<{ id: FeedFilter; label: string }> = [
    { id: 'all', label: '전체' },
    { id: 'live', label: '진행 중' },
    { id: 'lobby', label: '예정' },
];

function matches(card: FeedCard, filter: FeedFilter): boolean {
    if (filter === 'all') return card.status !== 'ended';
    if (filter === 'live') return card.status === 'live';
    return card.status === 'lobby';
}

export const LiveFeed: React.FC<{
    cards: FeedCard[];
    busy: boolean;
    notice: LiveNotice | null;
    onRetry: () => void;
    onCreate: (payload: CreatePayload) => void;
    onJoin: (id: number, division: LiveDivision) => void;
    onOpen: (id: number) => void;
    onInvalid: (title: string, reason: string) => void;
}> = ({ cards, busy, notice, onRetry, onCreate, onJoin, onOpen, onInvalid }) => {
    const [filter, setFilter] = useState<FeedFilter>('all');
    const [sheet, setSheet] = useState(false);
    const [title, setTitle] = useState('');
    const [workoutType, setWorkoutType] = useState<LiveWorkoutType>('amrap');
    const [durationSec, setDurationSec] = useState('600');
    const [repsPerRound, setRepsPerRound] = useState('10');
    const [division, setDivision] = useState<LiveDivision>('rx');
    const [joinId, setJoinId] = useState('');

    const visible = cards.filter((card) => matches(card, filter));

    const submit = () => {
        const duration = Number(durationSec);
        if (!Number.isFinite(duration) || duration < 10 || duration > 7200) {
            onInvalid('제한 시간을 확인하세요', '10초에서 120분 사이로 입력하세요.');
            return;
        }
        const reps = repsPerRound.trim() === '' ? null : Number(repsPerRound);
        if (reps !== null && (!Number.isInteger(reps) || reps < 1 || reps > 500)) {
            onInvalid('라운드당 렙을 확인하세요', '비우거나 1에서 500 사이 정수로 입력하세요.');
            return;
        }
        onCreate({
            title: title.trim() || '라이브 WOD',
            workoutType,
            durationSec: duration,
            repsPerRound: reps,
            division,
        });
    };

    const join = () => {
        const id = Number(joinId);
        if (!Number.isFinite(id) || id <= 0) {
            onInvalid('세션 번호를 입력하세요', '숫자 번호를 확인한 뒤 참가하세요.');
            return;
        }
        onJoin(id, division);
    };

    return (
        <div aria-hidden={sheet || undefined}>
            {notice && !sheet && (
                <div style={{ marginBottom: space.s16 }}>
                    <LiveErrorCard title={notice.title} reason={notice.reason} onRetry={onRetry} />
                </div>
            )}
            <h1 style={textStyle(24, 700, tokens.text.primary, 0)}>라이브</h1>
            <div style={{ marginTop: space.s16 }}>
                <LiveButton point={!sheet} disabled={busy} onClick={() => setSheet(true)}>세션 만들기</LiveButton>
            </div>
            <div role="tablist" aria-label="세션 필터" style={{ display: 'flex', gap: space.s8, marginTop: space.s16 }}>
                {filters.map((item) => {
                    const selected = filter === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            className="live-press live-state"
                            onClick={() => {
                                if (!selected) haptic('selection');
                                setFilter(item.id);
                            }}
                            style={{
                                flex: 1,
                                minHeight: space.s48,
                                borderRadius: radius.pill,
                                border: `${selected ? 2 : 1}px solid ${selected ? tokens.text.primary : tokens.border.subtle}`,
                                background: 'transparent',
                                color: selected ? tokens.text.primary : tokens.text.secondary,
                                fontWeight: selected ? 700 : 600,
                                fontSize: 13,
                                letterSpacing: 0,
                                fontFamily: 'inherit',
                                cursor: 'pointer',
                            }}
                        >
                            {item.label}
                        </button>
                    );
                })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: space.s12, marginTop: space.s16 }}>
                {visible.length === 0 ? (
                    <section style={cardStyle()}>
                        <LiveEmpty
                            title={filter === 'all' ? '아직 세션이 없습니다' : '이 조건의 세션이 없습니다'}
                            detail="세션을 만들거나 번호로 참가하세요."
                            hint="이 기기에 만든 세션과 참가한 세션이 여기에 표시됩니다."
                        />
                    </section>
                ) : visible.map((card) => (
                    <button
                        key={card.id}
                        type="button"
                        className="live-press"
                        onClick={() => onOpen(card.id)}
                        style={{
                            ...cardStyle(),
                            width: '100%',
                            textAlign: 'left',
                            color: tokens.text.primary,
                            fontFamily: 'inherit',
                            letterSpacing: 0,
                            cursor: 'pointer',
                            minHeight: space.s48,
                        }}
                    >
                        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: space.s8 }}>
                            {card.status === 'live' ? <LiveMark /> : (
                                <span style={{ fontSize: 13, fontWeight: 700, color: tokens.text.secondary }}>예정</span>
                            )}
                            <span style={{ fontSize: 13, color: tokens.text.muted }}>
                                {workoutLabel(card.workout_type)} · {durationLabel(card.duration_sec)}
                            </span>
                        </span>
                        <span style={{ display: 'block', marginTop: space.s8, fontSize: 17, fontWeight: 700 }}>{card.title}</span>
                        {card.participants !== null && card.participants > 0 && (
                            <span style={{ display: 'block', marginTop: space.s8, fontSize: 15, color: tokens.text.secondary }}>
                                참가 {card.participants}명
                            </span>
                        )}
                        <span style={{ display: 'block', marginTop: space.s8, fontSize: 13, color: tokens.text.muted }}>
                            Rx · Scaled 따로 집계
                        </span>
                    </button>
                ))}
            </div>

            <section style={{ marginTop: space.s24 }}>
                <h2 style={textStyle(17, 700, tokens.text.primary, 0)}>세션 번호로 참가</h2>
                <div style={{ marginTop: space.s12 }}>
                    <DivisionPicker value={division} onChange={setDivision} />
                </div>
                <div style={{ display: 'flex', gap: space.s8, marginTop: space.s12, alignItems: 'stretch' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <LiveField
                            label="세션 번호"
                            value={joinId}
                            onChange={(event) => setJoinId(event.target.value)}
                            inputProps={{ inputMode: 'numeric', 'aria-label': '세션 번호' }}
                        />
                    </div>
                    <div style={{ width: 96, flex: '0 0 auto', display: 'flex' }}>
                        <LiveButton disabled={busy} onClick={join}>참가</LiveButton>
                    </div>
                </div>
            </section>

            <SkippableFade
                open={sheet}
                enterMs={motion.sheetEnterMs}
                exitMs={motion.sheetExitMs}
                zIndex={1400}
                onClose={() => setSheet(false)}
            >
                <div
                    role="presentation"
                    onClick={() => setSheet(false)}
                    style={{ position: 'absolute', inset: 0, background: tokens.scrim }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="live-create-title"
                        onClick={(event) => event.stopPropagation()}
                        style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            maxHeight: '92vh',
                            overflow: 'auto',
                            background: tokens.bg.elevated,
                            border: `1px solid ${tokens.border.subtleElevated}`,
                            borderBottom: 'none',
                            borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
                            padding: space.s16,
                            boxShadow: 'none',
                        }}
                    >
                        <h2 id="live-create-title" style={textStyle(20, 700, tokens.text.primary, 0)}>세션 만들기</h2>
                        {notice && (
                            <div style={{ marginTop: space.s12 }}>
                                <LiveErrorCard title={notice.title} reason={notice.reason} onRetry={onRetry} />
                            </div>
                        )}
                        <p style={textStyle(15, 400, tokens.text.secondary, 8)}>
                            호스트가 시작하면 같은 서버 시계로 카운트됩니다.
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: space.s12, marginTop: space.s16 }}>
                            <LiveField label="세션 이름" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="라이브 WOD" />
                            <LiveField
                                select
                                label="유형"
                                value={workoutType}
                                onChange={(event) => setWorkoutType(event.target.value as LiveWorkoutType)}
                            >
                                <LiveMenuItem value="amrap">AMRAP</LiveMenuItem>
                                <LiveMenuItem value="for_time">For Time</LiveMenuItem>
                            </LiveField>
                            <LiveField
                                label="제한 시간 (초)"
                                type="number"
                                value={durationSec}
                                onChange={(event) => setDurationSec(event.target.value)}
                                inputProps={{ min: 10, max: 7200 }}
                            />
                            <LiveField
                                label="라운드당 렙"
                                value={repsPerRound}
                                onChange={(event) => setRepsPerRound(event.target.value)}
                                helperText="비우면 라운드와 렙을 따로 비교합니다."
                            />
                            <DivisionPicker value={division} onChange={setDivision} />
                            <LiveButton point disabled={busy} onClick={submit}>만들고 참가</LiveButton>
                            <LiveButton onClick={() => setSheet(false)}>닫기</LiveButton>
                        </div>
                    </div>
                </div>
            </SkippableFade>
        </div>
    );
};
