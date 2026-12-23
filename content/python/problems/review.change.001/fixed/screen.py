import settings
from quake import Quake


def quake_line(quake: Quake) -> str:
    line = f"{quake.magnitude} {quake.place}"
    if quake.felt:
        line += f", felt by {quake.felt}"
    return line


def quake_lines(quakes: list[Quake]) -> list[str]:
    return [
        quake_line(quake) for quake in quakes if quake.magnitude >= settings.alarm_from
    ]
