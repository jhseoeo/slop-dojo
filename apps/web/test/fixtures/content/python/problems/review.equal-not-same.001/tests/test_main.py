from main import Order, cups_ahead


def test_counts_the_orders_before_it() -> None:
    latte = Order("latte", "small")
    tea = Order("tea", "large")
    assert cups_ahead([latte, tea], latte) == 0
    assert cups_ahead([latte, tea], tea) == 1
