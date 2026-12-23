import asyncio

from main import capture


def test_both_shutters_before_either_file_is_saved() -> None:
    log: list[str] = []

    async def shoot(camera: str) -> str:
        log.append(f"shutter {camera}")
        for _ in range(20 if camera == "left" else 10):
            await asyncio.sleep(0)
        log.append(f"saved {camera}")
        return f"{camera}.jpg"

    files = asyncio.run(capture(["left", "right"], shoot))
    assert files == ["left.jpg", "right.jpg"]
    assert sorted(log[:2]) == ["shutter left", "shutter right"]
