from dataclasses import dataclass


@dataclass(eq=False)
class Key:
    room: int


first = Key(7)
second = Key(7)

print(first == second)
print([first, second].index(second))
print(first.room == second.room)
