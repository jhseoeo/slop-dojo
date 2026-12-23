from main import split_scenes


def test_a_script_with_one_scene() -> None:
    assert split_scenes(["A door opens.", "Hello?"]) == [["A door opens.", "Hello?"]]


def test_every_cut_starts_another_scene() -> None:
    scenes = split_scenes(["Hello?", "CUT", "It rains.", "CUT", "Good night."])
    assert len(scenes) == len(["Hello?", "It rains.", "Good night."])
    assert scenes[-1] == ["Good night."]
