from main import Visit, call_text


def test_a_cleared_nickname_falls_back_to_the_name() -> None:
    assert call_text(Visit("Mina Kim", nickname="")) == "Mina Kim, please come in"


def test_anyone_may_cut_when_no_stylist_is_chosen() -> None:
    assert call_text(Visit("Mina Kim", stylists=[])) == "Mina Kim, please come in"
