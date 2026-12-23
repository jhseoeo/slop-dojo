def show(stock: int | None) -> str:
    return str(stock or "unknown")


print(show(3))
print(show(None))
print(show(0))
