from main import Turn, next_turn


def test_example() -> None:
    route = [
        Turn("left", 100),
        Turn("right", 100),
        Turn("left", 100),
        Turn("left", 300),
    ]
    turn = next_turn(route, route[2])
    print(">", f"{turn.way} {turn.meters} m" if turn else "nothing")
