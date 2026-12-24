from tour import Tour


def tour_lines(tour: Tour) -> list[str]:
    return tour.left() or ["head back"]
