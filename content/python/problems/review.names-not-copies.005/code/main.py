def add_signs(signs: list[str], building: str, floors: list[int]) -> None:
    for floor in floors:
        text = building
        text += f" {floor}F"
        signs.append(text)
