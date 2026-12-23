from dataclasses import dataclass


@dataclass
class Robot:
    model: str
    floor: int


def others(robots: list[Robot], finder: Robot) -> list[Robot]:
    rest = list(robots)
    rest.remove(finder)
    return rest
