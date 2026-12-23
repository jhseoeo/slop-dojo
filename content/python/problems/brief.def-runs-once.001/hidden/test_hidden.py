import pytest

from main import call_taxi, phone


def test_the_phone_has_moved(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(phone, "place", "Station")
    assert call_taxi("Mina") == "Mina at Station"
    assert call_taxi("Mina", "City Hall") == "Mina at City Hall"
