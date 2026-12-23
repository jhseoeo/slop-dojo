from dataclasses import dataclass


@dataclass
class Ticket:
    hours: int
    pass_fee: int | None = None
