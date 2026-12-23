import settings
from ticket import Ticket


def change_rate(rate: int) -> None:
    settings.rate = rate


def fee(ticket: Ticket) -> int:
    if ticket.pass_fee is not None:
        return ticket.pass_fee
    return ticket.hours * settings.rate
