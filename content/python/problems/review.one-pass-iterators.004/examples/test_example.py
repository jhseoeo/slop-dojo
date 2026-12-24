from main import read_costs, shares


def test_example() -> None:
    receipts = ["30000 won", "50000 won", "20000 won"]
    print(">", ", ".join(str(n) for n in shares(read_costs(receipts))) or "empty list")
