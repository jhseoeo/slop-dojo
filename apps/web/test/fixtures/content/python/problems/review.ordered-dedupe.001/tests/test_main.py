from main import visited_stations


def test_each_station_once() -> None:
    stations = visited_stations(["Jamsil", "Gangnam", "Jamsil"])
    assert sorted(stations) == ["Gangnam", "Jamsil"]
