import json

import pytest

import settings
from main import App


def test_example(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "alarm_from", 4.0)
    app = App(lambda _: None)
    quake = {"code": "K17", "place": "Busan", "magnitude": 4.6, "felt": 0}
    app.receive(json.dumps([quake]))
    for magnitude in (4.0, 5.0):
        app.change_alarm(magnitude)
        print(">", ", ".join(app.lines()) or "empty list")
