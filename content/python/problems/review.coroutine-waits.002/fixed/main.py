from collections.abc import Callable, Coroutine

type Job = Callable[[], Coroutine[None, None, None]]


async def wash(soap: Job, rinse: Job, dry: Job) -> None:
    await soap()
    await rinse()
    await dry()
