def price() -> int:
    print("price")
    return 3


def order(cost: int = price()) -> int:
    print("order")
    return cost


print("ready")
print(order())
print(order())
