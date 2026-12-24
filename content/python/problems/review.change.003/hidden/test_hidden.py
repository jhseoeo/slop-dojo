from main import App
from practice import forgotten

ROOMS = ["Hall", "Lake", "Bats", "Organ"]


def test_the_first_flood_reaches_teams_already_inside() -> None:
    app = App(ROOMS)
    app.start("Noa")
    app.start("Theo")
    app.enter("Noa", "Hall")
    app.tap_water("Lake")
    assert app.lines("Noa") == ["Bats", "Organ", "20 min left"]
    assert app.lines("Theo") == ["Hall", "Bats", "Organ", "30 min left"]
    app.tap_water("Organ")
    assert app.lines("Noa") == ["Bats", "10 min left"]
    app.enter("Noa", "Bats")
    assert app.lines("Noa") == ["head back"]
    app.tap_water("Lake")
    assert app.lines("Noa") == ["Lake", "10 min left"]
    assert app.lines("Theo") == ["Hall", "Lake", "Bats", "30 min left"]


def test_a_room_comes_back_when_the_water_is_gone() -> None:
    app = App(ROOMS)
    app.tap_water("Hall")
    app.tap_water("Lake")
    app.start("Noa")
    app.enter("Noa", "Bats")
    app.tap_water("Lake")
    app.tap_water("Hall")
    assert app.lines("Noa") == ["Hall", "Lake", "Organ", "30 min left"]
    app.tap_water("Lake")
    assert app.lines("Noa") == ["Hall", "Organ", "20 min left"]


def test_practice_asks_for_every_room() -> None:
    app = App(ROOMS)
    app.tap_water("Lake")
    assert forgotten(ROOMS, ["Hall", "Bats"]) == ["Lake", "Organ"]
