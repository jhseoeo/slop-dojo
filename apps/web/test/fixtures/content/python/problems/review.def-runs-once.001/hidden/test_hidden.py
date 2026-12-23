from main import rent


def test_each_rental_has_its_own_code() -> None:
    assert rent("bike-3", 60).code != rent("bike-4", 60).code
