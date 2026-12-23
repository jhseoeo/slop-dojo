from collections.abc import Callable

import settings
from quake import Quake


def sound(quakes: list[Quake], heard: list[Quake], ring: Callable[[str], None]) -> None:
    for quake in quakes:
        if quake in heard:
            continue
        heard.append(quake)
        if quake.magnitude >= settings.alarm_from:
            ring(f"{quake.magnitude} {quake.place}")
