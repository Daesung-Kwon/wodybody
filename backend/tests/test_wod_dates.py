"""오늘의 WOD는 제목 날짜 또는 만든 날이 오늘인 것만."""

from datetime import date, datetime

from utils.wod_dates import program_is_for_day, title_matches_day


TODAY = date(2026, 12, 10)


def test_october_title_is_not_december_today():
    assert title_matches_day('10/17(금) M-Fit', TODAY) is False
    assert program_is_for_day('10/17(금) M-Fit', datetime(2026, 10, 17, 9, 0), TODAY) is False


def test_matching_month_day_title_is_today():
    assert program_is_for_day('12/10(목) M-Fit', datetime(2026, 12, 1, 9, 0), TODAY) is True


def test_explicit_other_year_is_not_today():
    assert program_is_for_day('2025-12-10 Engine', datetime(2025, 12, 10, 9, 0), TODAY) is False


def test_undated_program_counts_only_when_created_today():
    assert program_is_for_day('Fran', datetime(2026, 12, 10, 8, 0), TODAY) is True
    assert program_is_for_day('Fran', '2026-10-01T09:00:00', TODAY) is False


def test_minutes_in_the_title_are_not_a_date():
    assert title_matches_day('20분 EMOM', TODAY) is None
    assert program_is_for_day('20분 EMOM', None, TODAY) is False
