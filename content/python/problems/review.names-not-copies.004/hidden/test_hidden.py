from main import Waitlist


def test_the_opening_line_stays_when_someone_joins() -> None:
    waitlist = Waitlist()
    waitlist.join("Mina")
    at_opening = waitlist.waiting()
    waitlist.join("Joon")
    assert at_opening == ["Mina"]
    assert waitlist.waiting() == ["Mina", "Joon"]


def test_the_opening_line_stays_when_someone_leaves() -> None:
    waitlist = Waitlist()
    waitlist.join("Mina")
    waitlist.join("Joon")
    at_opening = waitlist.waiting()
    waitlist.leave("Mina")
    assert at_opening == ["Mina", "Joon"]
    assert waitlist.waiting() == ["Joon"]
