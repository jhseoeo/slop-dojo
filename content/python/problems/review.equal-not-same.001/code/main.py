from dataclasses import dataclass


@dataclass
class Turn:
    way: str
    meters: int


def next_turn(route: list[Turn], passed: Turn) -> Turn | None:
    after = route.index(passed) + 1
    return route[after] if after < len(route) else None
