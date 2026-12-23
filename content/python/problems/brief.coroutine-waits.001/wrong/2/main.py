from collections.abc import Callable, Coroutine

type Shoot = Callable[[str], Coroutine[None, None, str]]


async def capture(cameras: list[str], shoot: Shoot) -> list[str]:
    shots = [shoot(camera) for camera in cameras]
    return [await shot for shot in shots]
