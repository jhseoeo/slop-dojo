def visited_stations(taps: list[str]) -> list[str]:
    return list(dict.fromkeys(taps))
