from main import staff_sheet


def test_encore_songs_come_last() -> None:
    sheet = staff_sheet(["River", "Snow"], ["Home"])
    assert sheet == "staff only: 1 encore\nRiver\nSnow\nHome"


def test_a_show_without_an_encore() -> None:
    assert staff_sheet(["River"], []) == "staff only: 0 encore\nRiver"
