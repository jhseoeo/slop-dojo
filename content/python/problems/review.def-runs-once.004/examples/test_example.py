from main import announcement, change_flag


def test_example() -> None:
    change_flag("red")
    print(">", announcement("Get out."))
    change_flag("green")
