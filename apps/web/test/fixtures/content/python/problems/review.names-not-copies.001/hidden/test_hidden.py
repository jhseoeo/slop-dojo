from main import Parcel, print_labels


def test_printing_again_gives_the_same_labels() -> None:
    parcel = Parcel("Joon", 25, ["fragile"])
    print_labels(parcel)
    assert print_labels(parcel) == ["fragile", "heavy"]
