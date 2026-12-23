import pytest

from main import Movie, buy


def test_a_closed_movie_takes_no_money() -> None:
    printer: list[str] = []
    card: list[int] = []
    with pytest.raises(RuntimeError):
        list(buy(Movie("Up", on_sale=False), ["A1", "A2"], printer, card))
    assert card == []
    assert printer == []


def test_the_next_ticket_waits_until_the_last_one_is_taken() -> None:
    printer: list[str] = []
    card: list[int] = []
    printed = buy(Movie("Up", on_sale=True), ["A1", "A2"], printer, card)
    assert next(printed) == "A1"
    assert printer == ["Up A1"]
    assert next(printed) == "A2"
    assert printer == ["Up A1", "Up A2"]
    assert card == [24]
