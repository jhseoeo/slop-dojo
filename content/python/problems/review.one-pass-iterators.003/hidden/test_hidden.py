from main import board


def test_nobody_is_skipped_between_cars() -> None:
    waiting = iter(["Mina", "Joon", "Sora", "Ara", "Hoon"])
    assert board(waiting, 2) == ["Mina", "Joon"]
    assert board(waiting, 2) == ["Sora", "Ara"]
    assert board(waiting, 2) == ["Hoon"]
