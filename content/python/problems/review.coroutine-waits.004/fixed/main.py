import asyncio
from collections.abc import Callable, Coroutine

type Work = Coroutine[None, None, None]


async def release(
    towers: list[str], sound: Callable[[str], Work], open_gate: Callable[[], Work]
) -> None:
    sirens = [sound(tower) for tower in towers]
    await asyncio.gather(*sirens)
    await open_gate()
