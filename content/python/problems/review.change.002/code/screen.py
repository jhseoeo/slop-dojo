from calls import not_called
from person import Person
from state import away


def line(person: Person) -> str:
    text = f"{person.name} {person.phone}"
    if person.note:
        text += f": {person.note}"
    return text


def screen_lines(
    people: list[Person],
    called: list[Person],
    called_yesterday: list[Person],
) -> list[str]:
    left = [person for person in not_called(people, called) if person not in away]
    missed = [person for person in left if person not in called_yesterday]
    reached = [person for person in left if person in called_yesterday]
    return [line(person) for person in missed + reached]
