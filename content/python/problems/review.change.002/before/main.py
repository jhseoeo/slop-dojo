from person import Person
from screen import screen_lines


class App:
    def __init__(self, people: list[Person]) -> None:
        self.people = people
        self.called: list[Person] = []

    def call(self, person: Person) -> None:
        self.called.append(person)

    def close(self) -> None:
        self.called = []

    def lines(self) -> list[str]:
        return screen_lines(self.people, self.called)
