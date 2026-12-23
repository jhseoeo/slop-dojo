import settings
from ticket import Ticket


def change_rate(rate: int) -> None:
    settings.rate = rate


def fee(ticket: Ticket) -> int:
    return ticket.pass_fee or ticket.hours * settings.rate
