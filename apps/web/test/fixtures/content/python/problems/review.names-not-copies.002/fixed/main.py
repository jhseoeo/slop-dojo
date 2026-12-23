from dataclasses import dataclass


@dataclass(frozen=True)
class Move:
    item: str
    amount: int


def replay(stock: dict[str, int], moves: list[Move]) -> list[dict[str, int]]:
    current = stock.copy()
    history: list[dict[str, int]] = []
    for move in moves:
        current[move.item] = current.get(move.item, 0) + move.amount
        history.append(current.copy())
    return history
