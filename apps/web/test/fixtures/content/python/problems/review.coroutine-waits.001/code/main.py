import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

type Fetch = Callable[[str], Awaitable[int]]


@dataclass(frozen=True)
class Quote:
    flight: int
    hotel: int


async def quote_trip(city: str, flight_price: Fetch, hotel_price: Fetch) -> Quote:
    flight = flight_price(city)
    hotel = hotel_price(city)
    return Quote(flight=await flight, hotel=await hotel)


async def slow_price(city: str) -> int:
    await asyncio.sleep(0.1)
    return len(city) * 10_000
