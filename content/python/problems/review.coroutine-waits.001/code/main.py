from collections.abc import Callable, Coroutine

type Job = Callable[[], Coroutine[None, None, str]]


async def get_ready(find_blood: Job, clean_room: Job) -> list[str]:
    blood = find_blood()
    room = clean_room()
    return [await blood, await room]
