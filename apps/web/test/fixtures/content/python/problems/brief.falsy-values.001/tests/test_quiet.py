from main import quiet_from


def test_the_hour_someone_picked() -> None:
    assert quiet_from(21) == 21


def test_nobody_picked() -> None:
    assert quiet_from(None) == 22
