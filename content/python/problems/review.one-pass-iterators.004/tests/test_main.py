from main import read_costs, shares


def test_read_the_receipts() -> None:
    assert list(read_costs(["30000 won", "70000 won"])) == [30000, 70000]


def test_the_share_of_each_cost() -> None:
    assert shares([30000, 70000]) == [30, 70]
