from main import Turn, next_turn


def test_the_turn_after_this_one() -> None:
    route = [Turn("left", 200), Turn("right", 500), Turn("left", 50)]
    assert next_turn(route, route[0]) is route[1]
    assert next_turn(route, route[1]) is route[2]


def test_nothing_after_the_last_turn() -> None:
    route = [Turn("left", 200), Turn("right", 500)]
    assert next_turn(route, route[1]) is None
