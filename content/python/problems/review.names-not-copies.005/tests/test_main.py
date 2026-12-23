from main import add_signs


def test_one_sign_for_each_floor() -> None:
    signs: list[str] = []
    add_signs(signs, "Library", [1, 2])
    assert signs == ["Library 1F", "Library 2F"]
