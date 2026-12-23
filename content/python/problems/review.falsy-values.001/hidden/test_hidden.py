from main import Room, School, ringing_rooms


def test_a_teacher_turns_the_bell_off() -> None:
    rooms = [Room("1-1"), Room("1-2", bell=False)]
    assert ringing_rooms(School(bell=True, rooms=rooms)) == ["1-1"]
