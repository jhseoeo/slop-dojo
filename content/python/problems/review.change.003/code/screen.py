from settings import room_minutes
from tour import Tour


def tour_lines(tour: Tour) -> list[str]:
    left = tour.left()
    if not left:
        return ["head back"]
    return [*left, f"{len(left) * room_minutes} min left"]
