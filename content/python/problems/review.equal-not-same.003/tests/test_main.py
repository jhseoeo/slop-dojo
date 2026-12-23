from main import Car, uncouple


def test_the_broken_car_is_gone() -> None:
    train = [Car("coal", 20), Car("wood", 15), Car("salt", 30)]
    uncouple(train, train[1])
    assert [car.cargo for car in train] == ["coal", "salt"]
