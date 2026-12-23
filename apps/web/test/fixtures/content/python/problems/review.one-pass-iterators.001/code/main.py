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
    total = sum(d.amount for d in donations)
    largest = max((d.amount for d in donations), default=0)
    return Summary(total, largest)
