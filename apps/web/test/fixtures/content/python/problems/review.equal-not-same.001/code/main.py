from dataclasses import dataclass


@dataclass
class Order:
    drink: str
    size: str


def cups_ahead(queue: list[Order], order: Order) -> int:
    return queue.index(order)
