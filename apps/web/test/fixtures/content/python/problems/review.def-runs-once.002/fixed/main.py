from datetime import UTC, datetime


def turns_seven(birth_year: int) -> bool:
    return datetime.now(UTC).year - birth_year == 7
