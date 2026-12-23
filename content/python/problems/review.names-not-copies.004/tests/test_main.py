from main import Waitlist


def test_people_wait_in_the_order_they_came() -> None:
    waitlist = Waitlist()
    waitlist.join("Mina")
    waitlist.join("Joon")
    assert waitlist.waiting() == ["Mina", "Joon"]


def test_someone_leaves_the_line() -> None:
    waitlist = Waitlist()
    waitlist.join("Mina")
    waitlist.join("Joon")
    waitlist.leave("Mina")
    assert waitlist.waiting() == ["Joon"]
