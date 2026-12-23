from datetime import date

from main import late_checks


def test_only_the_late_checks() -> None:
    due = {"air filter": date(2001, 1, 1), "water pump": date(2999, 1, 1)}
    assert late_checks(due) == ["air filter"]


def test_nothing_to_check() -> None:
    assert late_checks({}) == []
