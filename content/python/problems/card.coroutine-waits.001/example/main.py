import asyncio


async def toast(bread: str) -> str:
    print("start", bread)
    await asyncio.sleep(0.1)
    print("done", bread)
    return f"hot {bread}"


async def main() -> None:
    job = toast("rye")
    print("called")
    plate = await job
    print(plate)


asyncio.run(main())
