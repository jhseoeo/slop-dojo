from dataclasses import dataclass


@dataclass(frozen=True)
class Reading:
    sensor: str
    celsius: float | None


def average_temperature(readings: list[Reading]) -> float | None:
    values = [r.celsius for r in readings if r.celsius is not None]
    if not values:
        return None
    return sum(values) / len(values)
