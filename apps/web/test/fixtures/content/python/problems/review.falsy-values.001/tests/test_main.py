from main import Booking, total_price


def test_uses_the_given_discount() -> None:
    assert total_price(Booking(2, 50_000, 20)) == 80_000


def test_uses_the_default_discount() -> None:
    assert total_price(Booking(1, 50_000)) == 45_000
