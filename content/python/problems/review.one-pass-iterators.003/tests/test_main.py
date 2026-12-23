from main import board


def test_a_full_car() -> None:
    assert board(iter(["Mina", "Joon", "Sora"]), 2) == ["Mina", "Joon"]


def test_fewer_people_than_seats() -> None:
    assert board(iter(["Mina"]), 2) == ["Mina"]
