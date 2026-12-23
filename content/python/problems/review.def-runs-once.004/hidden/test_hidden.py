from main import announcement, change_flag


def test_the_new_flag_is_announced() -> None:
    change_flag("red")
    assert announcement("Get out.") == "Sunset beach, red flag. Get out."
    change_flag("green")
    assert announcement("Come in.") == "Sunset beach, green flag. Come in."
