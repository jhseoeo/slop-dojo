from main import Waitlist


def test_example() -> None:
    waitlist = Waitlist()
    waitlist.join("Mina")
    waitlist.join("Joon")
    at_opening = waitlist.waiting()
    print(">", ", ".join(at_opening))
    waitlist.leave("Mina")
    waitlist.join("Sora")
    print(">", ", ".join(at_opening))
