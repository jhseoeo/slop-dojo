from screen import tour_lines
from tour import Tour


class App:
    def __init__(self, rooms: list[str]) -> None:
        self.rooms = rooms
        self.flooded: list[str] = []
        self.tours: dict[str, Tour] = {}

    def start(self, guide: str) -> None:
        self.tours[guide] = Tour(self.rooms, self.flooded)

    def enter(self, guide: str, room: str) -> None:
        self.tours[guide].enter(room)

    def tap_water(self, room: str) -> None:
        if room in self.flooded:
            self.flooded.remove(room)
        else:
            self.flooded.append(room)

    def lines(self, guide: str) -> list[str]:
        return tour_lines(self.tours[guide])
