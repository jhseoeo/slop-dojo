from dataclasses import dataclass


@dataclass
class Mug:
    color: str


shelf = [Mug("blue"), Mug("red"), Mug("blue")]
last = shelf[2]

print(Mug("red") in shelf)
print(shelf.index(last))
for i, mug in enumerate(shelf):
    print(i, mug is last)
