from itertools import count

numbers = count(1)
first = next(numbers)


def take(n: int = next(numbers)) -> int:
    return n


def fresh() -> int:
    return next(numbers)


print(take(), take())
print(fresh(), fresh())
print(first, take(9))
