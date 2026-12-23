from datetime import UTC, datetime

CURRENT_YEAR = datetime.now(UTC).year


def turns_seven(birth_year: int) -> bool:
    return CURRENT_YEAR - birth_year == 7
