from dataclasses import dataclass


@dataclass
class Car:
    cargo: str
    tons: int


def uncouple(train: list[Car], broken: Car) -> None:
    train[:] = [car for car in train if car is not broken]
