from main import Door, opens_for


def test_only_people_on_the_list_get_in() -> None:
    door = Door("cold storage", ["mina", "joon"])
    assert opens_for(door, "mina")
    assert not opens_for(door, "sora")


def test_a_door_without_a_list_opens_for_everyone() -> None:
    assert opens_for(Door("lobby", None), "sora")
