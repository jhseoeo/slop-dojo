import sys
import time

import pytest


def test_example(monkeypatch: pytest.MonkeyPatch) -> None:
    now = 9 * 60 * 60.0
    monkeypatch.setattr(time, "time", lambda: now)
    monkeypatch.delitem(sys.modules, "main", raising=False)
    import main

    log: list[main.Feeding] = []
    now += 3 * 60 * 60
    main.feed(log, 120)
    now += 20 * 60
    print(">", main.minutes_since(log), "minutes ago")
