from person import Person
from screen import screen_lines
from state import away


class App:
    def __init__(self, people: list[Person]) -> None:
        self.people = people
        self.called: list[Person] = []
        self.called_yesterday: list[Person] = []

    def call(self, person: Person) -> None:
        self.called.append(person)

    def write(self, person: Person, note: str) -> None:
        person.note = note

    def tap_away(self, person: Person) -> None:
        if person in away:
            away.remove(person)
        else:
            away.append(person)

    def close(self) -> None:
        self.called_yesterday = self.called
        self.called = []

    def lines(self) -> list[str]:
        return screen_lines(self.people, self.called, self.called_yesterday)
