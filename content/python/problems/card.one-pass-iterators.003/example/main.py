from collections.abc import Iterator


def cook() -> Iterator[str]:
    print("start")
    yield "wash"
    print("after wash")
    yield "cut"


steps = cook()
print("called")
for step in steps:
    print(step)
