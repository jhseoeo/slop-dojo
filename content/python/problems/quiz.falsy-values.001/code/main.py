def candles(colors: list[str] | None) -> str:
    chosen = colors or ["white"]
    return " ".join(chosen)


print(candles(["red", "blue"]))
print(candles([]))
print(candles(None))
