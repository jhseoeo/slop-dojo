from main import rent


def test_rents_a_bike() -> None:
    rental = rent("bike-3", 60)
    assert (rental.bike, rental.minutes) == ("bike-3", 60)
    assert len(rental.code) == 8
