from main import App
from practice import forgotten

ROOMS = ["Hall", "Lake", "Bats", "Organ"]


def test_a_flooded_room_leaves_the_screen() -> None:
    app = App(ROOMS)
    app.tap_water("Lake")
    app.start("Noa")
    app.enter("Noa", "Hall")
    assert app.lines("Noa") == ["Bats", "Organ", "20 min left"]


def test_a_room_floods_during_a_tour() -> None:
    app = App(ROOMS)
    app.tap_water("Lake")
    app.start("Noa")
    app.tap_water("Bats")
    assert app.lines("Noa") == ["Hall", "Organ", "20 min left"]


def test_rooms_a_new_guide_forgot() -> None:
    assert forgotten(ROOMS, ["Hall", "Organ"]) == ["Lake", "Bats"]
