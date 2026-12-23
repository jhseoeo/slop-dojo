import settings
from ticket import Ticket


def change_rate(rate: int) -> None:
    settings.rate = rate


def fee(ticket: Ticket) -> int:
    return ticket.hours * settings.rate
