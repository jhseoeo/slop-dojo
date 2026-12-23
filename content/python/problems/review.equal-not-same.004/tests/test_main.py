from main import Kid, still_inside


def test_who_is_still_inside() -> None:
    kids = [Kid("Mina", 6), Kid("Joon", 5), Kid("Sora", 6)]
    inside = still_inside(kids, [kids[2], kids[0]])
    assert [kid.name for kid in inside] == ["Joon"]


def test_everyone_is_out() -> None:
    kids = [Kid("Mina", 6), Kid("Joon", 5)]
    assert still_inside(kids, list(kids)) == []
