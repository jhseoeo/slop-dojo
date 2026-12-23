from main import rainy


def test_outdoor_places_are_left_out() -> None:
    tours = {"east": ["beach", "museum", "market"]}
    assert rainy(tours, "east", ["beach", "park"]) == ["museum", "market"]


def test_a_tour_with_no_outdoor_places() -> None:
    assert rainy({"old town": ["palace", "tea house"]}, "old town", ["beach"]) == [
        "palace",
        "tea house",
    ]
