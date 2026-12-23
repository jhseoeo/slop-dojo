from dataclasses import dataclass, field
from itertools import count

tags = count(1)


@dataclass
class Garment:
    owner: str
    kind: str
    tag: int = field(default_factory=lambda: next(tags))


def take_in(owner: str, kinds: list[str]) -> list[Garment]:
    return [Garment(owner, kind) for kind in kinds]
