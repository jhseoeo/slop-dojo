from dataclasses import dataclass


@dataclass
class Egg:
    size: str


box = [Egg("S"), Egg("L"), Egg("S")]
third = box[2]
box.remove(third)

print(box[0].size)
print(box[1] is third)
print(box[0] is Egg("L"))
