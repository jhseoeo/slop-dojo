from person import Person


def not_called(people: list[Person], called: list[Person]) -> list[Person]:
    return [person for person in people if person not in called]
