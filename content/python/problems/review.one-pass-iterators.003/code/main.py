from collections.abc import Iterator


def board(waiting: Iterator[str], seats: int) -> list[str]:
    group: list[str] = []
    for name in waiting:
        if len(group) == seats:
            break
        group.append(name)
    return group
