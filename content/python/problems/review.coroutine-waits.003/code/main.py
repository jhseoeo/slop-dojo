from collections.abc import Callable, Coroutine

type Job = Callable[[], Coroutine[None, None, str]]


async def welcome(heat: Job, pick_up: Job) -> str:
    warm = heat()
    guest = await pick_up()
    degrees = await warm
    return f"Welcome {guest}, your room is {degrees}."
