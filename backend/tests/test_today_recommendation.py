"""GET /api/today 가 다른 날짜 제목을 오늘 운동으로 붙이지 않는지."""

from datetime import date, datetime

from app import app
from config.database import db
from models.daily_assignment import DailyAssignments
from models.program import Programs
from routes.recommendations import generate_recommendation

TODAY = date(2026, 12, 10)


def test_picks_todays_title_instead_of_an_older_dated_wod(client, user_id):
    with app.app_context():
        old = Programs(
            creator_id=user_id,
            title='10/17(금) M-Fit',
            created_at=datetime(2026, 10, 17, 9, 0),
        )
        fresh = Programs(
            creator_id=user_id,
            title='12/10(목) M-Fit',
            created_at=datetime(2026, 12, 9, 9, 0),
        )
        db.session.add_all([old, fresh])
        db.session.commit()
        fresh_id = fresh.id

        assignment = generate_recommendation(user_id, today=TODAY, allow_xai=False)
        assert assignment.program_id == fresh_id
        assert assignment.program.title == '12/10(목) M-Fit'

        again = generate_recommendation(user_id, today=TODAY, allow_xai=False)
        assert again.program_id == fresh_id


def test_older_dated_library_becomes_an_empty_today(client, user_id):
    with app.app_context():
        old = Programs(
            creator_id=user_id,
            title='10/17(금) M-Fit',
            created_at=datetime(2026, 10, 17, 9, 0),
        )
        db.session.add(old)
        db.session.commit()

        assignment = generate_recommendation(user_id, today=TODAY, allow_xai=False)
        assert assignment.program_id is None
        assert '오늘 날짜의 WOD가 없습니다' in (assignment.ai_rationale or '')

        again = generate_recommendation(user_id, today=TODAY, allow_xai=False)
        assert again.program_id is None


def test_cached_stale_title_is_cleared_without_using_a_refresh(client, user_id):
    with app.app_context():
        old = Programs(
            creator_id=user_id,
            title='10/17(금) M-Fit',
            created_at=datetime(2026, 10, 17, 9, 0),
        )
        db.session.add(old)
        db.session.commit()
        cached = DailyAssignments(
            user_id=user_id,
            assignment_date=TODAY,
            program_id=old.id,
            source='fallback',
            ai_rationale='오늘은 가용 후보 중 무작위로 선정했습니다.',
            refresh_count=0,
        )
        db.session.add(cached)
        db.session.commit()

        assignment = generate_recommendation(user_id, today=TODAY, allow_xai=False)
        assert assignment.program_id is None
        assert assignment.refresh_count == 0
        assert '오늘 날짜의 WOD가 없습니다' in (assignment.ai_rationale or '')
