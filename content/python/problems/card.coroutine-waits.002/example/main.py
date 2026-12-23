import asyncio


async def toast(bread: str, seconds: float) -> str:
    print("start", bread)
    await asyncio.sleep(seconds)
    print("done", bread)
    return bread


async def main() -> None:
    rye = toast("rye", 0.1)
    oat = toast("oat", 0.1)
    await rye
    await oat
    print("---")
    print(await asyncio.gather(toast("corn", 0.4), toast("bun", 0.1)))


asyncio.run(main())
