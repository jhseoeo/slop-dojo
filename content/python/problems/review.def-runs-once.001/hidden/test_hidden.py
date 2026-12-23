import datetime as dt
import sys
import time
from types import ModuleType
from typing import Self

import pytest


class Clock:
    now = dt.datetime(2030, 5, 1, 9, 0, tzinfo=dt.UTC).timestamp()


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


def test_a_feeding_three_hours_after_the_app_started(main: ModuleType) -> None:
    log: list[object] = []
    Clock.now += 3 * 60 * 60
    main.feed(log, 120)
    Clock.now += 20 * 60
    assert main.minutes_since(log) == 20


def test_a_given_time_is_kept(main: ModuleType) -> None:
    log: list[object] = []
    main.feed(log, 120, Clock.now - 5 * 60)
    assert main.minutes_since(log) == 5
    main.feed(log, 90, Clock.now - 90 * 60)
    assert main.minutes_since(log) == 5
