from main import bolt_report


def test_one_loose_bolt_stops_the_ride() -> None:
    assert bolt_report(iter([True, False, True])) == "3 bolts, stop"
