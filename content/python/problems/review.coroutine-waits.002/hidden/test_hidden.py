import asyncio

from main import wash


def test_each_step_waits_for_the_one_before() -> None:
    log: list[str] = []

    async def step(name: str, turns: int) -> None:
        log.append(f"start {name}")
        for _ in range(turns):
            await asyncio.sleep(0)
        log.append(f"done {name}")

    asyncio.run(
        wash(
            lambda: step("soap", 30),
            lambda: step("rinse", 20),
            lambda: step("dry", 10),
        )
    )
    assert log == [
        "start soap",
        "done soap",
        "start rinse",
        "done rinse",
        "start dry",
        "done dry",
    ]
