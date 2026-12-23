from main import Order, cups_ahead


def test_the_same_drink_ordered_twice() -> None:
    first = Order("latte", "small")
    second = Order("latte", "small")
    assert cups_ahead([first, Order("tea", "large"), second], second) == 2
