from main import staff_sheet


def test_example() -> None:
    songs = ["River", "Snow"]
    staff_sheet(songs, ["Home"])
    print(">", ", ".join(songs))
