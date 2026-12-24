from screen import tour_lines
from tour import Tour


class App:
    def __init__(self, rooms: list[str]) -> None:
        self.rooms = rooms
        self.tours: dict[str, Tour] = {}

    def start(self, guide: str) -> None:
        self.tours[guide] = Tour(self.rooms)

    def enter(self, guide: str, room: str) -> None:
        self.tours[guide].enter(room)

    def lines(self, guide: str) -> list[str]:
        return tour_lines(self.tours[guide])
