import asyncio

from main import quote_trip


def test_asks_both_at_the_same_time() -> None:
    running = 0
    most = 0

    async def price(_city: str) -> int:
        nonlocal running, most
        running += 1
        most = max(most, running)
        await asyncio.sleep(0.01)
        running -= 1
        return 1

    asyncio.run(quote_trip("Busan", price, price))
    assert most == 2
