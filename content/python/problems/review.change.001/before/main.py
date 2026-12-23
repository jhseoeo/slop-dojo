from collections.abc import Callable

import settings
from alarm import sound
from quake import Quake, read_quakes
from screen import quake_lines


class App:
    def __init__(self, ring: Callable[[str], None]) -> None:
        self.ring = ring
        self.quakes: list[Quake] = []
        self.heard: list[Quake] = []

    def receive(self, text: str) -> None:
        self.quakes = read_quakes(text)
        sound(self.quakes, self.heard, self.ring)

    def change_alarm(self, magnitude: float) -> None:
        settings.alarm_from = magnitude

    def lines(self) -> list[str]:
        return quake_lines(self.quakes)
