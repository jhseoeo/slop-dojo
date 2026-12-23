from dataclasses import dataclass


@dataclass
class Part:
    kind: str
    mm: int


def missing(needed: list[Part], box: list[Part]) -> list[Part]:
    left = list(box)
    short: list[Part] = []
    for part in needed:
        if part in left:
            left.remove(part)
        else:
            short.append(part)
    return short
