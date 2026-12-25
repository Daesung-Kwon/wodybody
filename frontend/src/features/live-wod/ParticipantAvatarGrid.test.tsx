import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ParticipantAvatarGrid from './ParticipantAvatarGrid';
import { expressionFor } from './participantAvatar';
import { PARTICIPANT_AVATAR_COPY } from './participantAvatarCopy';

const people = Array.from({ length: 21 }, (_, index) => ({
    nickname: index === 1 ? '아주아주아주아주긴닉네임입니다' : `멤버${index + 1}`,
    completed: index < 3,
    participant_id: index + 1,
}));

describe('ParticipantAvatarGrid', () => {
    it('pins me first, truncates long nicknames, and toggles overflow', () => {
        render(
            <ParticipantAvatarGrid
                participants={people}
                nickname="멤버5"
                participantId={5}
                sessionLive
                width={390}
                height={844}
            />,
        );
        const tiles = document.querySelectorAll('[data-avatar-tile]');
        expect(tiles).toHaveLength(17);
        expect(tiles[0]).toHaveAttribute('data-avatar-me', '');
        expect(screen.getByText(PARTICIPANT_AVATAR_COPY.me)).toBeInTheDocument();
        const longNick = screen.getByTitle('아주아주아주아주긴닉네임입니다');
        expect(longNick).toHaveStyle({ textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
        fireEvent.click(screen.getByRole('button', { name: PARTICIPANT_AVATAR_COPY.expandAll }));
        expect(document.querySelectorAll('[data-avatar-tile]')).toHaveLength(21);
        fireEvent.click(screen.getByRole('button', { name: PARTICIPANT_AVATAR_COPY.collapse }));
        expect(document.querySelectorAll('[data-avatar-tile]')).toHaveLength(17);
        expect(screen.getByText('+4명')).toBeInTheDocument();
    });

    it('renders loading, error, empty, waiting, live, and done states', () => {
        const { rerender } = render(
            <ParticipantAvatarGrid participants={[]} loading width={390} height={844} />,
        );
        expect(screen.getByLabelText(PARTICIPANT_AVATAR_COPY.loading)).toBeInTheDocument();

        rerender(
            <ParticipantAvatarGrid participants={[]} error onRetry={() => undefined} width={390} height={844} />,
        );
        expect(screen.getByText(PARTICIPANT_AVATAR_COPY.error)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: PARTICIPANT_AVATAR_COPY.retry })).toBeInTheDocument();

        rerender(<ParticipantAvatarGrid participants={[]} width={390} height={844} />);
        expect(screen.getByText(PARTICIPANT_AVATAR_COPY.empty)).toBeInTheDocument();

        rerender(
            <ParticipantAvatarGrid
                participants={[
                    { nickname: '하늘', completed: false, participant_id: 1 },
                    { nickname: '바다', completed: true, participant_id: 2 },
                ]}
                sessionLive
                width={1280}
                height={800}
                showTodayCounts
            />,
        );
        expect(document.querySelector('[data-avatar-face="live"]')).not.toBeNull();
        expect(document.querySelector('[data-avatar-face="done"]')).not.toBeNull();
        expect(document.querySelector('[data-avatar-done]')).not.toBeNull();
        expect(screen.getByText('오늘 완주 1 / 2명')).toBeInTheDocument();
        expect(screen.getByLabelText(/바다 완주/)).toBeInTheDocument();
    });

    it('renders deterministic state expressions and keeps calm distinct from ready', () => {
        const waitingPeople = Array.from({ length: 12 }, (_, index) => ({
            nickname: `대기${index + 1}`,
            completed: false,
            participant_id: index + 1,
        }));
        const { rerender } = render(
            <ParticipantAvatarGrid participants={waitingPeople} width={390} height={844} />,
        );
        const waitingTiles = Array.from(document.querySelectorAll('[data-avatar-tile]'));
        expect(waitingTiles.length).toBe(12);
        for (const tile of waitingTiles) {
            expect(tile).toHaveAttribute('data-avatar-face', 'waiting');
            const expression = tile.getAttribute('data-avatar-expression');
            expect(['calm', 'curious', 'chill', 'ready']).toContain(expression);
        }
        const waitingExpressions = new Set(waitingTiles.map((tile) => tile.getAttribute('data-avatar-expression')));
        expect(waitingExpressions.size).toBeGreaterThan(1);

        rerender(
            <ParticipantAvatarGrid participants={waitingPeople} sessionLive width={1280} height={800} />,
        );
        const liveTiles = Array.from(document.querySelectorAll('[data-avatar-tile]'));
        for (const tile of liveTiles) {
            expect(tile).toHaveAttribute('data-avatar-face', 'live');
            expect(['focused', 'pumped', 'grit', 'wink-go', 'huff', 'steady']).toContain(
                tile.getAttribute('data-avatar-expression'),
            );
        }

        rerender(
            <ParticipantAvatarGrid
                participants={waitingPeople.map((person) => ({ ...person, completed: true }))}
                sessionLive
                width={390}
                height={844}
            />,
        );
        const doneTiles = Array.from(document.querySelectorAll('[data-avatar-tile]'));
        for (const tile of doneTiles) {
            expect(tile).toHaveAttribute('data-avatar-face', 'done');
            expect(['joy', 'beam', 'wink-yay', 'sparkle', 'relieved', 'proud']).toContain(
                tile.getAttribute('data-avatar-expression'),
            );
        }

        const calmKey = Array.from({ length: 40 }, (_, index) => `id:${index + 1}`).find(
            (key) => expressionFor('waiting', key) === 'calm',
        );
        const readyKey = Array.from({ length: 40 }, (_, index) => `id:${index + 1}`).find(
            (key) => expressionFor('waiting', key) === 'ready',
        );
        expect(calmKey).toBeTruthy();
        expect(readyKey).toBeTruthy();
        rerender(
            <ParticipantAvatarGrid
                participants={[
                    { nickname: '차분', completed: false, participant_id: Number(calmKey!.slice(3)) },
                    { nickname: '준비', completed: false, participant_id: Number(readyKey!.slice(3)) },
                ]}
                width={390}
                height={844}
            />,
        );
        const calmSvg = document.querySelector('[data-avatar-expression="calm"]');
        const readySvg = document.querySelector('[data-avatar-expression="ready"]');
        expect(calmSvg?.innerHTML).toContain('r="2.5"');
        expect(readySvg?.innerHTML).toContain('#F5F5F7');
        expect(readySvg?.innerHTML).toContain('q4.2 3.8 8.4 0');
    });

    it('shows a mobile scroll hint when the grid can scroll and hides it at the bottom', () => {
        const members = Array.from({ length: 18 }, (_, index) => ({
            nickname: `멤버${index + 1}`,
            completed: false,
            participant_id: index + 1,
        }));
        render(
            <ParticipantAvatarGrid
                participants={members}
                sessionLive
                width={375}
                height={553}
                compactScroll
                fillHeight
                visibleRows={1}
            />,
        );
        const grid = document.querySelector('[data-avatar-grid]') as HTMLDivElement;
        Object.defineProperty(grid, 'scrollHeight', { configurable: true, value: 240 });
        Object.defineProperty(grid, 'clientHeight', { configurable: true, value: 80 });
        Object.defineProperty(grid, 'scrollTop', { configurable: true, writable: true, value: 0 });
        fireEvent.scroll(grid);
        expect(document.querySelector('[data-avatar-scroll-hint]')).not.toBeNull();
        expect(grid).toHaveAttribute('aria-label', PARTICIPANT_AVATAR_COPY.scrollForMore);

        Object.defineProperty(grid, 'scrollTop', { configurable: true, writable: true, value: 160 });
        fireEvent.scroll(grid);
        expect(document.querySelector('[data-avatar-scroll-hint]')).toBeNull();
    });
});
