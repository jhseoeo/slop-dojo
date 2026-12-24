from tour import Tour


def forgotten(rooms: list[str], said: list[str]) -> list[str]:
    tour = Tour(rooms)
    for room in said:
        tour.enter(room)
    return tour.left()
