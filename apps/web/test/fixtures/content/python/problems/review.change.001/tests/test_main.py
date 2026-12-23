from main import change_rate, fee
from ticket import Ticket


def test_the_rate_can_change() -> None:
    assert fee(Ticket(2)) == 6
    change_rate(5)
    assert fee(Ticket(2)) == 10


def test_a_pass_has_its_own_fee() -> None:
    assert fee(Ticket(2, pass_fee=4)) == 4
