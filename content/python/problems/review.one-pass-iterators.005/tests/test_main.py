from main import night_report


def test_a_night_with_two_bright_values() -> None:
    lines = iter(["12.5", "80.0", "9.5", "64.0"])
    assert night_report(lines) == "brightest 80.0, 2 over 50"
