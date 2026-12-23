from main import add_signs


def test_signs_of_every_building_are_ordered_together() -> None:
    signs: list[str] = []
    floors = [1, 2]
    add_signs(signs, "Library", floors)
    add_signs(signs, "Gym", floors)
    assert signs == ["Library 1F", "Library 2F", "Gym 1F", "Gym 2F"]
    assert floors == [1, 2]
