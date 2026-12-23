from dataclasses import dataclass


@dataclass
class Door:
    name: str
    allowed: list[str] | None


def opens_for(door: Door, employee: str) -> bool:
    if not door.allowed:
        return True
    return employee in door.allowed
