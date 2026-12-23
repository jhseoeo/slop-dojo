import asyncio

from main import get_ready


async def blood() -> str:
    return "blood ready"


async def room() -> str:
    return "room ready"


def test_both_are_ready() -> None:
    lines = asyncio.run(get_ready(blood, room))
    assert lines == ["blood ready", "room ready"]
