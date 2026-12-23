from main import take_in


def test_every_garment_is_taken_in() -> None:
    garments = take_in("Mina", ["coat", "shirt"])
    assert [garment.owner for garment in garments] == ["Mina", "Mina"]
    assert [garment.kind for garment in garments] == ["coat", "shirt"]


def test_a_garment_has_a_tag() -> None:
    assert take_in("Joon", ["coat"])[0].tag > 0
