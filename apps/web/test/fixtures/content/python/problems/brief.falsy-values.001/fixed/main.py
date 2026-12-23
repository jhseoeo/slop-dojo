DEFAULT_QUIET_HOUR = 22


def quiet_from(hour: int | None) -> int:
    return DEFAULT_QUIET_HOUR if hour is None else hour
