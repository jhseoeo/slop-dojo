from datetime import UTC, date, datetime

TODAY = datetime.now(UTC).date()


def late_checks(due: dict[str, date]) -> list[str]:
    return [name for name, day in due.items() if day < TODAY]
