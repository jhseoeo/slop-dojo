from main import Feeding, feed


def test_the_amount_is_written_down() -> None:
    log: list[Feeding] = []
    feed(log, 120)
    assert [feeding.ml for feeding in log] == [120]


def test_a_time_can_be_given() -> None:
    log: list[Feeding] = []
    feed(log, 90, 600.0)
    assert log == [Feeding(90, 600.0)]
