import asyncio

from main import release


def test_the_gate_opens_last() -> None:
    done: list[str] = []

    async def sound(tower: str) -> None:
        done.append(tower)

    async def open_gate() -> None:
        done.append("gate")

    asyncio.run(release(["Mill", "Ford"], sound, open_gate))
    assert done == ["Mill", "Ford", "gate"]
