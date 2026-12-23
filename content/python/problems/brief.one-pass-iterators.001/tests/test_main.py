from main import bolt_report


def test_every_bolt_passed() -> None:
    assert bolt_report(iter([True, True, True])) == "3 bolts, ok"
