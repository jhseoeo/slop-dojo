from main import Child, kitchen_lines


def test_a_missing_form_does_not_look_safe() -> None:
    lines = kitchen_lines([Child("Sora", None), Child("Joon", "")])
    assert len(lines) == len(["Sora", "Joon"])
    assert "Sora" in lines[0]
    assert "none" not in lines[0].lower()
