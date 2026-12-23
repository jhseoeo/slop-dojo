from main import quiet_from


def test_midnight_stays_midnight() -> None:
    assert quiet_from(0) == 0
