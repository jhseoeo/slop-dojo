import asyncio


async def step(name: str, seconds: float) -> None:
    print("start", name)
    await asyncio.sleep(seconds)
    print("done", name)


async def main() -> None:
    soup = asyncio.create_task(step("boil", 0.4))
    print("boil is on its way")
    await step("cut", 0.1)
    await soup
    bowls = [step("bowl 1", 0.1), step("bowl 2", 0.2)]
    await asyncio.gather(*bowls)


asyncio.run(main())
