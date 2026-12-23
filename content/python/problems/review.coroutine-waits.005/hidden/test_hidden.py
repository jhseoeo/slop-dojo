import asyncio

from main import print_all


def test_one_part_on_the_plate_at_a_time() -> None:
    log: list[str] = []

    async def step(name: str) -> None:
        log.append(f"start {name}")
        for _ in range(20):
            await asyncio.sleep(0)
        log.append(f"done {name}")

    asyncio.run(print_all(["wheel", "roof"], step, lambda: step("clear")))
    assert log == [
        "start wheel",
        "done wheel",
        "start clear",
        "done clear",
        "start roof",
        "done roof",
        "start clear",
        "done clear",
    ]
