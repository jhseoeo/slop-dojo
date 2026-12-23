from main import screen_lines


def test_the_screen_stays_empty_between_verses() -> None:
    assert screen_lines(["on the river", "", "", "Spring will come"]) == [
        "on the river",
        "",
        "",
        "Spring will come",
    ]
