from main import Turn, next_turn


def test_the_same_turn_comes_twice() -> None:
    route = [
        Turn("left", 100),
        Turn("right", 100),
        Turn("left", 100),
        Turn("left", 300),
    ]
    turn = next_turn(route, route[2])
    assert turn is not None
    assert (turn.way, turn.meters) == ("left", 300)
    first = next_turn(route, route[0])
    assert first is not None
    assert (first.way, first.meters) == ("right", 100)
