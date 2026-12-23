def add_drink(cart: list[str]) -> None:
    cart.append("tea")


order = ["rice"]
add_drink(order)
print(order)

more = order
more += ["soup"]
print(order)

more = more + ["cake"]
print(order)
print(more)

name = "Mina"
full = name
full += " Kim"
print(name)
print(full)
