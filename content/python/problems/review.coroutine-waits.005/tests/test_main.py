import asyncio

from main import print_all


def test_every_part_is_printed() -> None:
    done: list[str] = []

    async def print_part(part: str) -> None:
        done.append(part)

    async def clear() -> None:
        done.append("clear")

    asyncio.run(print_all(["wheel", "roof"], print_part, clear))
    assert done == ["wheel", "clear", "roof", "clear"]
