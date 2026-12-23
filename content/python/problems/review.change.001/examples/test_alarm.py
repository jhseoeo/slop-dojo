import json

from main import App


def test_example() -> None:
    rung: list[str] = []
    app = App(rung.append)
    for felt in (0, 3):
        quake = {"code": "K17", "place": "Busan", "magnitude": 4.6, "felt": felt}
        app.receive(json.dumps([quake]))
        print(">", ", ".join(rung))
