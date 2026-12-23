import json

from main import App

BUSAN = {"code": "K17", "place": "Busan", "magnitude": 4.6, "felt": 120}
JEJU = {"code": "K18", "place": "Jeju", "magnitude": 4.1, "felt": 0}
ULSAN = {"code": "K19", "place": "Ulsan", "magnitude": 2.3, "felt": 5}


def test_a_quake_rings_once() -> None:
    rung: list[str] = []
    app = App(rung.append)
    app.receive(json.dumps([BUSAN, ULSAN]))
    app.receive(json.dumps([BUSAN, ULSAN]))
    assert rung == ["4.6 Busan"]


def test_the_list_shows_how_many_felt_it() -> None:
    app = App(print)
    app.receive(json.dumps([BUSAN, JEJU, ULSAN]))
    assert app.lines() == ["4.6 Busan, felt by 120", "4.1 Jeju"]
