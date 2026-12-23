from quake import Quake


def quake_lines(quakes: list[Quake]) -> list[str]:
    return [f"{quake.magnitude} {quake.place}" for quake in quakes]
