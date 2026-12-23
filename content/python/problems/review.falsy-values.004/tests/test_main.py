from main import screen_lines


def test_spaces_at_the_end_are_removed() -> None:
    assert screen_lines(["Snow is falling  ", "on the river"]) == [
        "Snow is falling",
        "on the river",
    ]


def test_notes_for_the_band_are_left_out() -> None:
    assert screen_lines(["Snow is falling", None, "on the river"]) == [
        "Snow is falling",
        "on the river",
    ]
