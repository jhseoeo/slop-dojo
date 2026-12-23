import asyncio

from main import wash


def test_every_step_once() -> None:
    done: list[str] = []

    async def step(name: str) -> None:
        done.append(name)

    asyncio.run(wash(lambda: step("soap"), lambda: step("rinse"), lambda: step("dry")))
    assert done == ["soap", "rinse", "dry"]
