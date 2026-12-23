from main import swap_seats


def test_people_who_ended_up_in_a_new_seat() -> None:
    seats = {"Mina": "1A", "Joon": "4C", "Sora": "7B"}
    assert swap_seats(seats, [("Mina", "Joon")]) == ["Mina", "Joon"]
    assert seats == {"Mina": "4C", "Joon": "1A", "Sora": "7B"}


def test_someone_who_came_back_to_the_first_seat() -> None:
    seats = {"Mina": "1A", "Joon": "4C", "Sora": "7B"}
    swaps = [("Mina", "Joon"), ("Joon", "Sora"), ("Mina", "Sora")]
    assert sorted(swap_seats(seats, swaps)) == ["Joon", "Sora"]
