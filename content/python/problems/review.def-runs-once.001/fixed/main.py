import time
from dataclasses import dataclass


@dataclass
class Feeding:
    ml: int
    at: float


def feed(
    log: list[Feeding],
    ml: int,
    at: float | None = None,
) -> None:
    if at is None:
        at = time.time()
    log.append(Feeding(ml, at))


def minutes_since(log: list[Feeding]) -> int:
    last = max(feeding.at for feeding in log)
    return int(time.time() - last) // 60
