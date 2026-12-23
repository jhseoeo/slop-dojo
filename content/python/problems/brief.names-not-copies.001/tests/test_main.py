from main import swap_seats


def test_two_people_trade_seats() -> None:
    seats = {"Mina": "1A", "Joon": "4C"}
    swap_seats(seats, [("Mina", "Joon")])
    assert seats == {"Mina": "4C", "Joon": "1A"}


def test_nobody_asked_to_move() -> None:
    assert swap_seats({"Mina": "1A"}, []) == []
