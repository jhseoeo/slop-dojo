from main import Kid, still_inside


def test_one_of_the_two_minas_is_out() -> None:
    kids = [Kid("Mina", 6), Kid("Joon", 5), Kid("Mina", 6)]
    inside = still_inside(kids, [kids[0], kids[1]])
    assert [id(kid) for kid in inside] == [id(kids[2])]
    inside = still_inside(kids, [kids[2], kids[1]])
    assert [id(kid) for kid in inside] == [id(kids[0])]
