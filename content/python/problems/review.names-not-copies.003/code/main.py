def split_scenes(script: list[str]) -> list[list[str]]:
    scenes: list[list[str]] = []
    scene: list[str] = []
    for line in script:
        if line == "CUT":
            scenes.append(scene)
            scene.clear()
        else:
            scene.append(line)
    scenes.append(scene)
    return scenes
