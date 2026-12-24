import datetime as dt
import sys
from typing import Self

import pytest


class Clock(dt.datetime):
    day = 30

    @classmethod
    def now(cls, tz: dt.tzinfo | None = None) -> Self:
        return cls(2030, 12, 1, 6, tzinfo=tz) + dt.timedelta(days=cls.day - 1)


def test_example(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(dt, "datetime", Clock)
    monkeypatch.setattr(Clock, "day", 30)
    monkeypatch.delitem(sys.modules, "main", raising=False)
    import main

    due = {
        "air filter": dt.date(2030, 12, 31),
        "water pump": dt.date(2031, 1, 3),
        "fire alarm": dt.date(2031, 1, 5),
    }
    Clock.day += 5
    print(">", ", ".join(main.late_checks(due)) or "empty list")
