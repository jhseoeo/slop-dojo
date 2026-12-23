import asyncio

from main import get_ready


def test_both_are_going_before_either_is_done() -> None:
    log: list[str] = []

    async def work(name: str) -> str:
        log.append(f"start {name}")
        for _ in range(20):
            await asyncio.sleep(0)
        log.append(f"done {name}")
        return f"{name} ready"

    lines = asyncio.run(get_ready(lambda: work("blood"), lambda: work("room")))
    assert lines == ["blood ready", "room ready"]
    assert sorted(log[:2]) == ["start blood", "start room"]
