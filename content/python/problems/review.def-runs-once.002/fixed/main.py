from datetime import UTC, date, datetime


def late_checks(due: dict[str, date]) -> list[str]:
    today = datetime.now(UTC).date()
    return [name for name, day in due.items() if day < today]
