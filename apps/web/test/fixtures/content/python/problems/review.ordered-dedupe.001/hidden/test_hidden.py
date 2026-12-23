from main import visited_stations


def test_keeps_the_order_of_the_first_visit() -> None:
    taps = [
        "Sadang",
        "Bangbae",
        "Seocho",
        "Gyodae",
        "Gangnam",
        "Yeoksam",
        "Seolleung",
        "Samseong",
        "Sadang",
        "Jamsil",
        "Guui",
    ]
    expected = [s for i, s in enumerate(taps) if s not in taps[:i]]
    assert visited_stations(taps) == expected
