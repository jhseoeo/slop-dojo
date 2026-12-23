from main import fee
from ticket import Ticket


def test_a_free_pass() -> None:
    assert fee(Ticket(2, pass_fee=0)) == 0
