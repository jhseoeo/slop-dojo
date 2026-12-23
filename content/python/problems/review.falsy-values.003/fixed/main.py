from dataclasses import dataclass


@dataclass
class Food:
    name: str
    days_left: int | None


def eat_soon(fridge: list[Food]) -> list[str]:
    return [
        food.name
        for food in fridge
        if food.days_left is not None and food.days_left <= 3
    ]
