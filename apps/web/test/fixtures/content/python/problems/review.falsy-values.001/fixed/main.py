from dataclasses import dataclass

DEFAULT_DISCOUNT = 10


@dataclass(frozen=True)
class Booking:
    nights: int
    nightly_rate: int
    discount_percent: int | None = None


def total_price(booking: Booking) -> int:
    discount = booking.discount_percent
    if discount is None:
        discount = DEFAULT_DISCOUNT
    price = booking.nights * booking.nightly_rate
    return price - price * discount // 100
