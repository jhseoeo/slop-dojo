import asyncio


async def slide(kid: str) -> None:
    print("up", kid)
    await asyncio.sleep(0.1)
    print("down", kid)


async def main() -> None:
    mina = slide("Mina")
    joon = slide("Joon")
    print("ready")
    await joon
    await mina


asyncio.run(main())
