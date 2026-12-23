from dataclasses import dataclass


@dataclass
class Turn:
    way: str
    meters: int


def next_turn(route: list[Turn], passed: Turn) -> Turn | None:
    for i, turn in enumerate(route):
        if turn is passed and i + 1 < len(route):
            return route[i + 1]
    return None
