from main import take_in


def test_example() -> None:
    garments = take_in("Mina", ["coat", "shirt"]) + take_in("Joon", ["dress"])
    print(">", ", ".join(garment.kind for garment in garments if garment.tag == 1))
