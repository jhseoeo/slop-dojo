from dataclasses import dataclass


@dataclass
class Kid:
    name: str
    age: int


def still_inside(kids: list[Kid], out: list[Kid]) -> list[Kid]:
    return [kid for kid in kids if kid not in out]
