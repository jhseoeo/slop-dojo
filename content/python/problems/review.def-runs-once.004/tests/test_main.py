from main import announcement, beach, change_flag


def test_the_flag_comes_before_the_message() -> None:
    assert announcement("Lunch is ready.") == (
        "Sunset beach, green flag. Lunch is ready."
    )


def test_the_flag_changes() -> None:
    change_flag("yellow")
    assert beach.flag == "yellow"
    change_flag("green")
