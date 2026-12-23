from main import Reading, average_temperature


def test_zero_degrees_counts() -> None:
    assert average_temperature([Reading("door", 0.0), Reading("bed", 6.0)]) == 3.0
