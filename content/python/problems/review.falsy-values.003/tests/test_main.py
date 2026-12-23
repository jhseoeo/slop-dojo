from main import Food, eat_soon


def test_food_that_goes_off_within_three_days() -> None:
    fridge = [Food("tofu", 1), Food("spinach", 3), Food("cheese", 12)]
    assert eat_soon(fridge) == ["tofu", "spinach"]


def test_food_without_a_date_is_left_out() -> None:
    assert eat_soon([Food("honey", None)]) == []
