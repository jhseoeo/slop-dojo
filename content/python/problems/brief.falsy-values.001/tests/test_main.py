from main import Child, kitchen_lines


def test_the_food_a_child_cannot_eat() -> None:
    assert kitchen_lines([Child("Mina", "peanut")]) == ["Mina: peanut"]


def test_a_blank_field_means_none() -> None:
    assert kitchen_lines([Child("Joon", "")]) == ["Joon: none"]
