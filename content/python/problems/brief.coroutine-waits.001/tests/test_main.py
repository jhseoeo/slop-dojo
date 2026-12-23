import asyncio

from main import capture


async def shoot(camera: str) -> str:
    return f"{camera}.jpg"


def test_the_files_in_order() -> None:
    files = asyncio.run(capture(["left", "right"], shoot))
    assert files == ["left.jpg", "right.jpg"]
