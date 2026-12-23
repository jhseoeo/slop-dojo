from dataclasses import dataclass


@dataclass
class Room:
    name: str
    bell: bool | None = None


@dataclass
class School:
    bell: bool
    rooms: list[Room]


def ringing_rooms(school: School) -> list[str]:
    names: list[str] = []
    for room in school.rooms:
        rings = school.bell if room.bell is None else room.bell
        if rings:
            names.append(room.name)
    return names
