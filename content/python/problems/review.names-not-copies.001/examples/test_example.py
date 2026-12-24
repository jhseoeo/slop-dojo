from main import rainy


def test_example() -> None:
    tours = {"east": ["beach", "museum", "market"]}
    rainy(tours, "east", ["beach"])
    print(">", ", ".join(tours["east"]))
