from main import Food, eat_soon


def test_food_that_goes_off_today() -> None:
    assert eat_soon([Food("milk", 0), Food("tofu", 1)]) == ["milk", "tofu"]
