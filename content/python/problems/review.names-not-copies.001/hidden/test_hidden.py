from main import rainy


def test_guests_can_still_choose_the_usual_tour() -> None:
    tours = {"east": ["beach", "museum", "market"]}
    assert rainy(tours, "east", ["beach"]) == ["museum", "market"]
    assert tours["east"] == ["beach", "museum", "market"]
