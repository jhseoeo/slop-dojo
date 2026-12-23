from dataclasses import dataclass, field
from uuid import uuid4


@dataclass
class Rental:
    bike: str
    minutes: int
    code: str = field(default=uuid4().hex[:8])


def rent(bike: str, minutes: int) -> Rental:
    return Rental(bike=bike, minutes=minutes)
