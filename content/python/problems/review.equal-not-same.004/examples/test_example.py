from main import Kid, still_inside


def test_example() -> None:
    kids = [Kid("Mina", 6), Kid("Joon", 5), Kid("Mina", 6)]
    inside = still_inside(kids, [kids[0], kids[1]])
    print(">", ", ".join(kid.name for kid in inside) or "empty list")
