from main import Door, opens_for


def test_nobody_is_left_on_the_list() -> None:
    assert not opens_for(Door("cold storage", []), "sora")
