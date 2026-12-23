from main import night_report


def test_a_quiet_night() -> None:
    assert night_report(iter(["12.5", "50.0"])) == "brightest 50.0, 0 over 50"


def test_a_long_night_of_steady_light() -> None:
    lines = ("50.5" for _ in range(20000))
    assert night_report(lines) == "brightest 50.5, 20000 over 50"
