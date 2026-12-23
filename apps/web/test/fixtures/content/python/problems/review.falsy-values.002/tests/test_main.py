from main import Reading, average_temperature


def test_skips_sensors_without_a_reading() -> None:
    readings = [Reading("door", 4.0), Reading("roof", None), Reading("bed", 8.0)]
    assert average_temperature(readings) == 6.0


def test_no_readings() -> None:
    assert average_temperature([Reading("roof", None)]) is None
