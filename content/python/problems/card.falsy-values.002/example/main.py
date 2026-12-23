from dataclasses import dataclass


@dataclass
class Plant:
    name: str
    days: int | None


fern = Plant("fern", 3)
cactus = Plant("cactus", None)
mint = Plant("mint", 0)

print(fern.days or "no record")
print(cactus.days or "no record")
print(mint.days or "no record")

print(cactus.days is None)
print(mint.days is None)

print("no record" if mint.days is None else mint.days)
