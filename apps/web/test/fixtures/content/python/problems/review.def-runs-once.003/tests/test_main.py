from main import shipping_fee


def test_fee_below_the_limit() -> None:
    assert shipping_fee(30_000) == 3_000


def test_free_from_the_limit() -> None:
    assert shipping_fee(50_000) == 0
