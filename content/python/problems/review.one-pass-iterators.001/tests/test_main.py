from main import heaviest_first


def test_the_plane_can_take_everything() -> None:
    assert heaviest_first(["12", "30", "8"], 50) == []


def test_no_bags() -> None:
    assert heaviest_first([], 50) == []
