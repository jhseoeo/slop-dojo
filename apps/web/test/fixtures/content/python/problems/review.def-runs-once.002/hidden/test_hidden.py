from datetime import UTC, datetime, tzinfo
from typing import Self

import pytest

import main


class LaterYear(datetime):
    @classmethod
    def now(cls, tz: tzinfo | None = None) -> Self:
        return cls(2040, 1, 1, tzinfo=tz or UTC)


def test_still_right_after_new_year(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "datetime", LaterYear)
    assert main.turns_seven(2033)
