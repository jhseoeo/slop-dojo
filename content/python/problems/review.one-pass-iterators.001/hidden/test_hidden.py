from main import heaviest_first


def test_the_bags_are_too_heavy() -> None:
    assert heaviest_first(["12", "30", "18"], 50) == [30, 18, 12]
