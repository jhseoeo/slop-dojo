from main import Robot, others


def test_everyone_but_the_finder() -> None:
    robots = [Robot("R2", 1), Robot("K5", 1), Robot("R2", 2)]
    told = others(robots, robots[1])
    assert [(robot.model, robot.floor) for robot in told] == [
        ("R2", 1),
        ("R2", 2),
    ]
