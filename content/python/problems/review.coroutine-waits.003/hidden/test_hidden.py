import asyncio

from main import welcome


def test_the_stove_is_on_while_the_guest_rides() -> None:
    log: list[str] = []

    async def work(name: str, answer: str) -> str:
        log.append(f"start {name}")
        for _ in range(20):
            await asyncio.sleep(0)
        log.append(f"done {name}")
        return answer

    words = asyncio.run(
        welcome(lambda: work("heat", "22C"), lambda: work("ride", "Mina"))
    )
    assert words == "Welcome Mina, your room is 22C."
    assert sorted(log[:2]) == ["start heat", "start ride"]
