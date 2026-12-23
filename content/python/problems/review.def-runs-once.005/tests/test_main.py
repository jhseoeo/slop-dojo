from main import minutes_left


def test_time_is_up() -> None:
    assert minutes_left(0) == 0
