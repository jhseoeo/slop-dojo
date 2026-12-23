from dataclasses import dataclass


@dataclass
class Mug:
    color: str
    ml: int


mine = Mug("blue", 300)
yours = Mug("blue", 300)
same = mine

print(mine == yours)
print(mine is yours)
print(mine is same)
yours.ml = 500
print(mine == yours)
