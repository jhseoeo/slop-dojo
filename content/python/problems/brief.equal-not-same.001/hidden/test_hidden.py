from main import Robot, others


def test_a_robot_of_the_same_model_on_the_same_floor() -> None:
    robots = [Robot("R2", 1), Robot("R2", 1), Robot("K5", 2)]
    told = others(robots, robots[1])
    assert [id(robot) for robot in told] == [id(robots[0]), id(robots[2])]
