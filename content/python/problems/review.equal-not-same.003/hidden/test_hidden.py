from main import Car, uncouple


def test_the_last_coal_car_is_broken() -> None:
    train = [Car("coal", 20), Car("wood", 15), Car("coal", 20)]
    uncouple(train, train[2])
    assert [car.cargo for car in train] == ["coal", "wood"]


def test_the_first_coal_car_is_broken() -> None:
    train = [Car("coal", 20), Car("wood", 15), Car("coal", 20)]
    uncouple(train, train[0])
    assert [car.cargo for car in train] == ["wood", "coal"]
