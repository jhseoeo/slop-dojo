from main import call_taxi


def test_a_given_place() -> None:
    assert call_taxi("Mina", "City Hall") == "Mina at City Hall"


def test_no_place() -> None:
    assert call_taxi("Mina") == "Mina at Home"
