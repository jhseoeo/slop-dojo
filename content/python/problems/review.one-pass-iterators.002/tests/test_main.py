import pytest

from main import Movie, buy


def test_tickets_are_paid_for_and_printed() -> None:
    printer: list[str] = []
    card: list[int] = []
    assert list(buy(Movie("Up", on_sale=True), ["A1", "A2"], printer, card)) == [
        "A1",
        "A2",
    ]
    assert printer == ["Up A1", "Up A2"]
    assert card == [24]


def test_a_closed_movie_is_an_error() -> None:
    with pytest.raises(RuntimeError):
        list(buy(Movie("Up", on_sale=False), ["A1"], [], []))
