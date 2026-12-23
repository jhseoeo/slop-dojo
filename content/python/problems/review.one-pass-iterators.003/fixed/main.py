from collections.abc import Iterator


def board(waiting: Iterator[str], seats: int) -> list[str]:
    group: list[str] = []
    for name in waiting:
        group.append(name)
        if len(group) == seats:
            break
    return group
