from main import board


def test_example() -> None:
    waiting = iter(["Mina", "Joon", "Sora", "Ara", "Hoon"])
    for _ in range(2):
        print(">", ", ".join(board(waiting, 2)))
