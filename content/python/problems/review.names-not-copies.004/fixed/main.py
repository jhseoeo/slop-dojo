class Waitlist:
    def __init__(self) -> None:
        self._names: list[str] = []

    def join(self, name: str) -> None:
        self._names.append(name)

    def leave(self, name: str) -> None:
        self._names.remove(name)

    def waiting(self) -> list[str]:
        return list(self._names)
