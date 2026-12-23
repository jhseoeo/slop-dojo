from main import Room, School, ringing_rooms


def test_every_room_follows_the_school() -> None:
    rooms = [Room("1-1"), Room("1-2")]
    assert ringing_rooms(School(bell=True, rooms=rooms)) == ["1-1", "1-2"]
    assert ringing_rooms(School(bell=False, rooms=rooms)) == []


def test_a_teacher_turns_the_bell_on() -> None:
    rooms = [Room("1-1"), Room("1-2", bell=True)]
    assert ringing_rooms(School(bell=False, rooms=rooms)) == ["1-2"]
