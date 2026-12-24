from main import Car, uncouple


def test_example() -> None:
    train = [Car("coal", 20), Car("wood", 15), Car("coal", 20)]
    uncouple(train, train[2])
    print(">", ", ".join(car.cargo for car in train))
