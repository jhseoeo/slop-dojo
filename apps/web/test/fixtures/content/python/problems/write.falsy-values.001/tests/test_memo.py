from main import memo_line


def test_shows_the_memo() -> None:
    assert memo_line("Leave it at the door") == "Leave it at the door"


def test_no_memo() -> None:
    assert memo_line(None) == "(no memo)"


def test_an_empty_memo_stays_empty() -> None:
    assert memo_line("") == ""
