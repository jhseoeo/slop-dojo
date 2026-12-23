DEFAULT_QUIET_HOUR = 22


def quiet_from(hour: int | None) -> int:
    return hour or DEFAULT_QUIET_HOUR
