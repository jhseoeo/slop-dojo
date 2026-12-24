from main import split_scenes


def test_example() -> None:
    scenes = split_scenes(["Hello?", "CUT", "It rains.", "CUT", "Good night."])
    for scene in (scenes[0], scenes[2]):
        print(">", " ".join(scene))
