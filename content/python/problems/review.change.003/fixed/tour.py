class Tour:
    def __init__(self, rooms: list[str], flooded: list[str] | None = None) -> None:
        self.rooms = rooms
        self.flooded = [] if flooded is None else flooded
        self.seen: list[str] = []

    def enter(self, room: str) -> None:
        self.seen.append(room)

    def left(self) -> list[str]:
        closed = self.seen + self.flooded
        return [room for room in self.rooms if room not in closed]
