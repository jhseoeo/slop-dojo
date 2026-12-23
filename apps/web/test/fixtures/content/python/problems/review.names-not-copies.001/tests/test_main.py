from main import Parcel, print_labels


def test_light_parcel() -> None:
    assert print_labels(Parcel("Mina", 3, ["fragile"])) == ["fragile"]


def test_heavy_parcel() -> None:
    assert print_labels(Parcel("Joon", 25, ["fragile"])) == ["fragile", "heavy"]
