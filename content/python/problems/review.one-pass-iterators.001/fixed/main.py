def heaviest_first(lines: list[str], limit: int) -> list[int]:
    weights = list(map(int, lines))
    if sum(weights) <= limit:
        return []
    return sorted(weights, reverse=True)
