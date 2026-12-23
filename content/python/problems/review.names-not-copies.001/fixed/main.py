def rainy(tours: dict[str, list[str]], name: str, outdoor: list[str]) -> list[str]:
    stops = list(tours[name])
    for place in outdoor:
        if place in stops:
            stops.remove(place)
    return stops
