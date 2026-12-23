def swap_seats(seats: dict[str, str], swaps: list[tuple[str, str]]) -> list[str]:
    before = dict(seats)
    for a, b in swaps:
        seats[a], seats[b] = seats[b], seats[a]
    return [name for name in seats if seats[name] != before[name]]
