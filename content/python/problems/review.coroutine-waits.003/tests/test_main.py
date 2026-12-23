import asyncio

from main import welcome


async def heat() -> str:
    return "22C"


async def pick_up() -> str:
    return "Mina"


def test_the_words_on_the_door() -> None:
    words = asyncio.run(welcome(heat, pick_up))
    assert words == "Welcome Mina, your room is 22C."
