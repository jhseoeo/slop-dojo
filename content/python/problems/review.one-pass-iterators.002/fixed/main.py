from collections.abc import Iterator
from dataclasses import dataclass


@dataclass
class Movie:
    title: str
    on_sale: bool


def tickets(
    movie: Movie,
    seats: list[str],
    printer: list[str],
) -> Iterator[str]:
    if not movie.on_sale:
        raise RuntimeError("sales are closed")
    for seat in seats:
        printer.append(f"{movie.title} {seat}")
        yield seat


def buy(
    movie: Movie, seats: list[str], printer: list[str], card: list[int]
) -> Iterator[str]:
    if not movie.on_sale:
        raise RuntimeError("sales are closed")
    printed = tickets(movie, seats, printer)
    card.append(12 * len(seats))
    return printed
