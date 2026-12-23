import asyncio

from main import release


def test_all_towers_sound_together_before_the_gate_opens() -> None:
    log: list[str] = []

    async def sound(tower: str) -> None:
        log.append(f"start {tower}")
        for _ in range(20):
            await asyncio.sleep(0)
        log.append(f"done {tower}")

    async def open_gate() -> None:
        log.append("gate")

    asyncio.run(release(["Mill", "Ford", "Bend"], sound, open_gate))
    assert sorted(log[:3]) == ["start Bend", "start Ford", "start Mill"]
    assert sorted(log[3:6]) == ["done Bend", "done Ford", "done Mill"]
    assert log[6:] == ["gate"]
