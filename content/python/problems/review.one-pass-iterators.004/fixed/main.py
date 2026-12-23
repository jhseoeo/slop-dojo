from collections.abc import Iterable, Iterator


def read_costs(receipts: list[str]) -> Iterator[int]:
    for receipt in receipts:
        yield int(receipt.removesuffix(" won"))


def shares(costs: Iterable[int]) -> list[int]:
    costs = list(costs)
    total = sum(costs)
    return [cost * 100 // total for cost in costs]
