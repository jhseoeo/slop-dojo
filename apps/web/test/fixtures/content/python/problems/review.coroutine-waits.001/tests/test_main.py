import asyncio

from main import Quote, quote_trip


async def flight(_city: str) -> int:
    return 90_000


async def hotel(_city: str) -> int:
    return 60_000


def test_quotes_both_prices() -> None:
    assert asyncio.run(quote_trip("Busan", flight, hotel)) == Quote(90_000, 60_000)
