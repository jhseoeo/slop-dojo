from main import read_costs, shares


def test_shares_of_the_receipts() -> None:
    receipts = ["30000 won", "50000 won", "20000 won"]
    assert shares(read_costs(receipts)) == [30, 50, 20]
