from main import split_scenes


def test_each_scene_keeps_its_own_lines() -> None:
    script = ["A door opens.", "Hello?", "CUT", "It rains.", "CUT", "Good night."]
    assert split_scenes(script) == [
        ["A door opens.", "Hello?"],
        ["It rains."],
        ["Good night."],
    ]
