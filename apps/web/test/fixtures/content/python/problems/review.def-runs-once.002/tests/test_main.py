from datetime import UTC, datetime

from main import turns_seven


def test_turns_seven_this_year() -> None:
    year = datetime.now(UTC).year
    assert turns_seven(year - 7)
    assert not turns_seven(year - 6)
