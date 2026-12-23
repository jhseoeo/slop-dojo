from main import take_in


def test_every_garment_has_its_own_tag() -> None:
    coat, shirt = take_in("Mina", ["coat", "shirt"])
    (dress,) = take_in("Joon", ["dress"])
    assert shirt.tag == coat.tag + 1
    assert dress.tag == shirt.tag + 1
