import json

from main import App


def quake(code: str, place: str, magnitude: float, felt: int) -> dict[str, object]:
    return {"code": code, "place": place, "magnitude": magnitude, "felt": felt}


def test_a_quake_rings_once_while_people_report_it() -> None:
    rung: list[str] = []
    app = App(rung.append)
    app.change_alarm(4.0)
    for felt in (0, 3, 120):
        app.receive(json.dumps([quake("K17", "Busan", 4.6, felt)]))
    assert rung == ["4.6 Busan"]
    assert app.lines() == ["4.6 Busan, felt by 120"]


def test_a_second_quake_in_the_same_place_rings() -> None:
    rung: list[str] = []
    app = App(rung.append)
    app.change_alarm(4.0)
    first = quake("K17", "Busan", 4.6, 120)
    app.receive(json.dumps([first]))
    app.receive(json.dumps([quake("K20", "Busan", 4.6, 120), first]))
    assert rung == ["4.6 Busan", "4.6 Busan"]


def test_the_list_follows_the_alarm_setting() -> None:
    app = App(print)
    busan = quake("K17", "Busan", 4.6, 1)
    app.receive(json.dumps([busan, quake("K19", "Ulsan", 2.3, 0)]))
    app.change_alarm(2.0)
    assert app.lines() == ["4.6 Busan, felt by 1", "2.3 Ulsan"]
    app.change_alarm(5.0)
    assert app.lines() == []
    app.change_alarm(4.0)
    assert app.lines() == ["4.6 Busan, felt by 1"]
