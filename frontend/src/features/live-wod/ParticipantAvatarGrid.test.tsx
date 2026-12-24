import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ParticipantAvatarGrid from './ParticipantAvatarGrid';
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
});
