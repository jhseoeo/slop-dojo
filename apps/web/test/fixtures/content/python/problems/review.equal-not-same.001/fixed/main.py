from dataclasses import dataclass


@dataclass
class Order:
    drink: str
    size: str


def cups_ahead(queue: list[Order], order: Order) -> int:
    return next(i for i, o in enumerate(queue) if o is order)
