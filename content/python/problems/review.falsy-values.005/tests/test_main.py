from main import Visit, call_text


def test_the_nickname_comes_first() -> None:
    assert call_text(Visit("Mina Kim", nickname="Momo")) == "Momo, please come in"


def test_the_first_choice_of_stylist() -> None:
    visit = Visit("Mina Kim", stylists=["Joon", "Sora"])
    assert call_text(visit) == "Mina Kim, Joon is ready"
