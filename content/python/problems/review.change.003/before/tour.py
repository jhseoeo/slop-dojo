class Tour:
    def __init__(self, rooms: list[str]) -> None:
        self.rooms = rooms
        self.seen: list[str] = []

    def enter(self, room: str) -> None:
        self.seen.append(room)

    def left(self) -> list[str]:
        return [room for room in self.rooms if room not in self.seen]
