import asyncio
from collections.abc import Callable, Coroutine

type Job = Callable[[], Coroutine[None, None, str]]


async def get_ready(find_blood: Job, clean_room: Job) -> list[str]:
    blood, room = await asyncio.gather(find_blood(), clean_room())
    return [blood, room]
