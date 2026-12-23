from main import staff_sheet


def test_the_audience_does_not_see_the_encore() -> None:
    songs = ["River", "Snow"]
    encore = ["Home"]
    sheet = staff_sheet(songs, encore)
    assert sheet == "staff only: 1 encore\nRiver\nSnow\nHome"
    assert songs == ["River", "Snow"]
    assert encore == ["Home"]
