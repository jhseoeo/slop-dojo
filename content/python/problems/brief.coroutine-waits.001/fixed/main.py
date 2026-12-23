import asyncio
from collections.abc import Callable, Coroutine

type Shoot = Callable[[str], Coroutine[None, None, str]]


async def capture(cameras: list[str], shoot: Shoot) -> list[str]:
    return await asyncio.gather(*[shoot(camera) for camera in cameras])
