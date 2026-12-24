from calls import not_called
from person import Person


def line(person: Person) -> str:
    return f"{person.name} {person.phone}"


def screen_lines(people: list[Person], called: list[Person]) -> list[str]:
    return [line(person) for person in not_called(people, called)]
