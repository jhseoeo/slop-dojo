from main import Booking, total_price


def test_zero_means_no_discount() -> None:
    assert total_price(Booking(1, 50_000, 0)) == 50_000
