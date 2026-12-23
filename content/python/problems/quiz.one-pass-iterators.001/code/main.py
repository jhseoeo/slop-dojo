from collections.abc import Iterator


def letters() -> Iterator[str]:
    yield "a"
    yield "b"
    yield "c"


left = letters()
right = left

print(next(left))
print(list(right))
print(list(left))
print(list(letters()))
