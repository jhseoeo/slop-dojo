import datetime as dt
import sys
import time
from types import ModuleType
from typing import Self

import pytest


class Clock:
    now = dt.datetime(2030, 12, 30, 12, 0, tzinfo=dt.UTC).timestamp()


class FakeDatetime(dt.datetime):
    @classmethod
    def now(cls, tz: dt.tzinfo | None = None) -> Self:
        return cls.fromtimestamp(Clock.now, tz)

    @classmethod
    def today(cls) -> Self:
        return cls.now()

    @classmethod
    def utcnow(cls) -> Self:
        return cls.now(dt.UTC).replace(tzinfo=None)


class FakeDate(dt.date):
    @classmethod
    def today(cls) -> Self:
        return cls.fromtimestamp(Clock.now)


GMTIME, LOCALTIME, STRFTIME = time.gmtime, time.localtime, time.strftime


def gmtime(seconds: float | None = None) -> time.struct_time:
    return GMTIME(Clock.now if seconds is None else seconds)


def localtime(seconds: float | None = None) -> time.struct_time:
    return LOCALTIME(Clock.now if seconds is None else seconds)


def strftime(form: str, at: time.struct_time | None = None) -> str:
    return STRFTIME(form, localtime() if at is None else at)


@pytest.fixture
def main(monkeypatch: pytest.MonkeyPatch) -> ModuleType:
    # Start the program again with a clock that only the test moves.
    monkeypatch.setattr(Clock, "now", Clock.now)
    monkeypatch.setattr(time, "time", lambda: Clock.now)
    monkeypatch.setattr(time, "time_ns", lambda: int(Clock.now) * 10**9)
    monkeypatch.setattr(time, "gmtime", gmtime)
    monkeypatch.setattr(time, "localtime", localtime)
    monkeypatch.setattr(time, "strftime", strftime)
    monkeypatch.setattr(dt, "datetime", FakeDatetime)
    monkeypatch.setattr(dt, "date", FakeDate)
    monkeypatch.delitem(sys.modules, "main", raising=False)
    import main as program

    return program


def test_two_days_after_the_program_started(main: ModuleType) -> None:
    due = {
        "air filter": dt.date(2030, 12, 31),
        "water pump": dt.date(2031, 1, 3),
        "fire alarm": dt.date(2031, 1, 5),
    }
    assert main.late_checks(due) == []
    Clock.now += 3 * 24 * 60 * 60
    assert main.late_checks(due) == ["air filter"]
