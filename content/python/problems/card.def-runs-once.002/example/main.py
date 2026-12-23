size = 10
double = size * 2


def area(side: int | None = None) -> int:
    if side is None:
        side = size
    return side * side


size = 30
print(double)
print(area())
print(area(5))
