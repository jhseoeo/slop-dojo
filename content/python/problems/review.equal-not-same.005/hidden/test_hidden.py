from main import Part, missing


def test_one_of_three_screws_is_missing() -> None:
    needed = [Part("screw", 40), Part("screw", 40), Part("screw", 40)]
    box = [Part("screw", 40), Part("screw", 25), Part("screw", 40)]
    assert missing(needed, box) == [Part("screw", 40)]
    assert box == [Part("screw", 40), Part("screw", 25), Part("screw", 40)]
