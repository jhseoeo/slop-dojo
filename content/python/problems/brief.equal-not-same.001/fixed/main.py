from dataclasses import dataclass


@dataclass
class Robot:
    model: str
    floor: int


def others(robots: list[Robot], finder: Robot) -> list[Robot]:
    return [robot for robot in robots if robot is not finder]
