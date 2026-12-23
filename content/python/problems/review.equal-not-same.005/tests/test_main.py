from main import Part, missing


def test_a_part_is_missing() -> None:
    needed = [Part("screw", 40), Part("panel", 600)]
    assert missing(needed, [Part("panel", 600)]) == [Part("screw", 40)]


def test_nothing_is_missing() -> None:
    needed = [Part("screw", 40), Part("panel", 600)]
    box = [Part("panel", 600), Part("screw", 40)]
    assert missing(needed, box) == []
