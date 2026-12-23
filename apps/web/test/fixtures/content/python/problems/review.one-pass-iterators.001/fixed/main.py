import csv
from collections.abc import Iterable, Iterator
from dataclasses import dataclass


@dataclass(frozen=True)
class Donation:
    name: str
    amount: int


@dataclass(frozen=True)
class Summary:
    total: int
    largest: int


def read_donations(lines: Iterable[str]) -> Iterator[Donation]:
    for name, amount in csv.reader(lines):
        yield Donation(name, int(amount))


def summarize(donations: Iterable[Donation]) -> Summary:
    amounts = [d.amount for d in donations]
    return Summary(sum(amounts), max(amounts, default=0))
