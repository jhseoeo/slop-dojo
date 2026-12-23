from collections.abc import Callable, Coroutine

type Work = Coroutine[None, None, None]


async def print_all(
    parts: list[str], print_part: Callable[[str], Work], clear: Callable[[], Work]
) -> None:
    jobs = [print_part(part) for part in parts]
    for job in jobs:
        await job
        await clear()
