import json
from dataclasses import dataclass, field


@dataclass
class Quake:
    code: str
    place: str
    magnitude: float
    felt: int = field(compare=False)


def read_quakes(text: str) -> list[Quake]:
    return [
        Quake(row["code"], row["place"], row["magnitude"], row["felt"])
        for row in json.loads(text)
    ]
